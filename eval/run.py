"""Replay hand-labelled profile decisions with local Future AGI scoring and tracing."""
import argparse
import datetime as dt
import hashlib
from importlib.metadata import version
import json
import os
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
TZ = dt.timezone(dt.timedelta(hours=8))


def block_network(action, args):
    if action in {"socket.connect", "socket.sendto", "socket.getaddrinfo"}:
        raise PermissionError("The local evaluation process cannot use the network")


sys.addaudithook(block_network)
os.environ["LITELLM_LOCAL_MODEL_COST_MAP"] = "True"
from fi.evals import evaluate
from fi_instrumentation import FITracer, SimpleSpanProcessor
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

sink = InMemorySpanExporter()
provider = TracerProvider()
provider.add_span_processor(SimpleSpanProcessor(span_exporter=sink))
trace.set_tracer_provider(provider)
tracer = FITracer(provider.get_tracer("hackradar.local"))


def equals(actual, expected):
    result = evaluate("equals", engine="local", output=str(actual), expected_output=str(expected),
                      config={"case_sensitive": True})
    if result.status != "completed" or result.score not in (0, 1):
        raise RuntimeError(f"Evaluation failed: {result.error}")
    return int(result.score)


def span_data(span):
    return {"name": span.name, "trace_id": format(span.context.trace_id, "032x"),
            "span_id": format(span.context.span_id, "016x"),
            "parent": format(span.parent.span_id, "016x") if span.parent else None,
            "start_ns": str(span.start_time), "end_ns": str(span.end_time),
            "ms": round((span.end_time - span.start_time) / 1e6, 4),
            "status": span.status.status_code.name, "attributes": dict(span.attributes)}


def replay(case, data, engine, with_plan):
    profile = {"team": case.get("team", 1), "hours": case.get("hours", 24),
               "kvm": case.get("kvm", False), "focus": "Agent"}
    now = case.get("now", "2026-12-27T20:00:00+08:00")
    registered = case.get("registered", False)
    sink.clear()
    plan = None
    with tracer.start_as_current_span("HackRadar.screen", fi_span_kind="agent",
                                     attributes={"case.id":case["id"], "profile.team":profile["team"],
                                                 "profile.hours":profile["hours"], "profile.kvm":profile["kvm"],
                                                 "profile.registered":registered,"clock":now}) as run:
        with tracer.start_as_current_span("Evidence.lookup", fi_span_kind="retriever") as lookup:
            event = data["events"][case["event"]].copy()
            if case.get("remove_sources"):
                event["sources"] = []
            lookup.set_attribute("event.name", event["name"])
            lookup.set_attribute("sources.count", len(event["sources"]))
            lookup.set_attribute("sources.status", [s["review"]["status"] for s in event["sources"]])
        with tracer.start_as_current_span("Submit-only baseline", fi_span_kind="tool") as control:
            baseline = dt.datetime.fromisoformat(now) < dt.datetime.fromisoformat(event["submit"])
            control.set_attribute("fit", baseline)
        with tracer.start_as_current_span("Engine.decide", fi_span_kind="tool") as decision:
            payload = dict(event=event, profile=profile, registered=registered, now=now)
            result = subprocess.run(["node", HERE / "decide.cjs", engine], input=json.dumps(payload),
                                    text=True, capture_output=True, check=True, timeout=15)
            answer = json.loads(result.stdout)
            answer["deadline"] = dt.datetime.fromisoformat(answer["deadline"]).astimezone(TZ).isoformat()
            for key, value in answer.items():
                decision.set_attribute("decision."+key, "none" if value is None else value)
        fit = answer["state"] == "fit"
        gold = case["expected"] == "fit"
        if with_plan and case["id"] == "F1" and fit:
            sys.path.insert(0, str(ROOT))
            from planner import propose
            public = next(e for e in json.loads((ROOT/"catalog.json").read_text()) if e["id"] == event["id"])
            with tracer.start_as_current_span("planner.propose · Codex CLI", fi_span_kind="llm") as planning:
                planning.set_attribute("input.event", event["id"])
                plan = propose([public], profile["hours"], profile["focus"], profile["team"])[event["id"]]
                planning.set_attribute("output.title", plan["en"]["title"])
        with tracer.start_as_current_span("Future AGI · local equals", fi_span_kind="evaluator") as scoring:
            pairs = {"baseline":(baseline, gold), "fit":(fit, gold), "state":(answer["state"],case["expected"]),
                     "conflict":(answer["conflict"],case.get("conflict")), "part":(answer["part"],case["part"])}
            if "deadline" in case:
                pairs["deadline"] = answer["deadline"],case["deadline"]
            scores = {key:equals(*pair) for key,pair in pairs.items()}
            for key,score in scores.items():
                scoring.set_attribute("score."+key, score)
            scoring.set_attribute("expected.state", case["expected"])
        run.set_attribute("output.state", answer["state"])
        run.set_attribute("score.fit", scores["fit"])
    spans = sorted(sink.get_finished_spans(), key=lambda s:s.start_time)
    return {"case":case, "clock":now, "profile":profile, "registered":registered,
            "baseline_fit":baseline, "actual":answer, "scores":scores,
            "trace":[span_data(s) for s in spans], "plan":plan}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def fixture_hashes():
    # Exclude explanatory notes added after the original replay. Only the snapshot
    # time and unmodified event records are inputs to the 16 recorded decisions.
    data = json.loads((HERE/"evidence.json").read_text())
    inputs = {field:data[field] for field in ("when","events")}
    encoded = (json.dumps(inputs,indent=2,ensure_ascii=False)+"\n").encode()
    return {"cases.json":digest(HERE/"cases.json"), "evidence.json":hashlib.sha256(encoded).hexdigest(),
            "decide.cjs":digest(HERE/"decide.cjs")}


def timezone_probe(engine):
    # The two strings specify the same instant. Preserve the inconclusive source review.
    data = json.loads((HERE/"evidence.json").read_text())
    source = data["events"]["sglang"]["sources"][1]
    source["registration"] = "2027-01-04T16:00:00+00:00"
    case = {"id":"G5","event":"sglang","team":3,"title":"Two offsets, one instant",
            "expected":"check","part":"register","deadline":"2027-01-05T00:00:00+08:00"}
    probe = replay(case,data,engine,False)
    if not all(v for k,v in probe["scores"].items() if k!="baseline"):
        raise ValueError(f"Offset equivalence check failed: {probe['actual']}")
    print("G5 · separate UTC equivalence check",probe["actual"])
    return probe


def render():
    report = json.loads((HERE/"results.json").read_text())
    payload = json.dumps(report,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")
    html = (HERE/"report.html.in").read_text().replace("/*RUN_DATA*/",payload)
    (HERE/"report.html").write_text(html, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--plan", action="store_true", help="Opt in to one Codex CLI call on public event F1")
    parser.add_argument("--record-before", type=Path, help="Archive a pre-fix engine run instead of the current one")
    parser.add_argument("--render", action="store_true", help="Render the saved run only")
    args = parser.parse_args()
    if args.render:
        render()
        return
    engine = (args.record_before or ROOT/"engine.js").resolve()
    cases = json.loads((HERE/"cases.json").read_text())
    data = json.loads((HERE/"evidence.json").read_text())
    tests = fixture_hashes()
    rows = [replay(c,data,engine,args.plan) for c in cases]
    timezone = None if args.record_before else timezone_probe(engine)
    provider.shutdown()
    scores = {}
    for key in ("baseline","fit","state","conflict","part","deadline"):
        points = [r["scores"][key] for r in rows if key in r["scores"]]
        scores[key] = [sum(points),len(points)]
    meta = {"captured":dt.datetime.now(TZ).isoformat(timespec="seconds"),"engine_sha256":digest(engine),
            "fixtures":tests, "versions":{k:version(k) for k in ("ai-evaluation","fi-instrumentation-otel")},
            "scores":scores}
    print("Scores",scores,flush=True)
    for row in rows:
        if not all(v for k,v in row["scores"].items() if k!="baseline"):
            print("Mismatch", row["case"]["id"],row["actual"])
    if args.record_before:
        artifact = {**meta,"regression":next(row for row in rows if row["case"]["id"]=="S4")}
        (HERE/"before.json").write_text(json.dumps(artifact,indent=2,ensure_ascii=False)+"\n")
        return
    before = json.loads((HERE/"before.json").read_text())
    if before["fixtures"] != tests:
        raise ValueError("The pre-fix comparison requires the same fixtures and Node bridge")
    artifact = {**meta, "rows":rows, "before":before, "evidence":data, "timezone":timezone}
    (HERE/"results.json").write_text(json.dumps(artifact,indent=2,ensure_ascii=False)+"\n")
    render()
    if any(n!=m for k,(n,m) in scores.items() if k!="baseline"):
        raise SystemExit("One or more HackRadar checks failed. Review report.html.")


if __name__ == "__main__":
    main()
