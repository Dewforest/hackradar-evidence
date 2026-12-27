"""Score the browser's rule intake with local Future AGI spans and optional public Codex calls."""

import argparse
import datetime as dt
import json
from importlib.metadata import version
import subprocess
import sys

from run import HERE, ROOT, TZ, digest, equals, provider, sink, span_data, tracer

sys.path.insert(0, str(ROOT))
from planner import research

CLOCK = dt.datetime.fromisoformat("2026-12-27T20:00:00+08:00")


def js_data(path, key):
    return json.loads(
        path.read_text(encoding="utf-8")
        .removeprefix("globalThis." + key + " = ")
        .strip()
        .removesuffix(";")
    )


def inspect(sources, profile, options, targets):
    payload = dict(sources=sources, profile=profile, options=options, targets=targets)
    proc = subprocess.run(
        ["node", HERE / "intake.cjs"],
        input=json.dumps(payload),
        text=True,
        capture_output=True,
        timeout=15,
        check=True,
    )
    return json.loads(proc.stdout)


def trial(case, samples, cached, obtained, live):
    profile = {
        "team": case.get("team", 1),
        "hours": case.get("hours", 16),
        "focus": "Agent",
        "kvm": False,
    }
    options = {
        "registered": case.get("registered", False),
        "confirmed": case.get("confirmed", False),
        "now": int(CLOCK.timestamp() * 1000),
        "effort": 8,
    }
    targets = case.get("targets", [])
    sink.clear()
    with tracer.start_as_current_span(
        "HackRadar.intake",
        fi_span_kind="agent",
        attributes={
            "case.id": case["id"],
            "profile.team": profile["team"],
            "profile.hours": profile["hours"],
            "profile.registered": options["registered"],
            "profile.confirmed": options["confirmed"],
            "clock": CLOCK.isoformat(),
        },
    ) as root:
        with tracer.start_as_current_span(
            "Load public excerpts" if case["id"][0] == "P" else "Load synthetic input",
            fi_span_kind="retriever",
        ) as load:
            if "sample" in case:
                event = samples[case["sample"]]
                sources = event["sources"]
                load.set_attribute("event", event["name"])
                load.set_attribute("urls", [s["url"] for s in sources])
            else:
                sources = [{"text": s, "url": ""} for s in case["texts"]]
            texts = [s["text"] for s in sources]
            load.set_attribute("count", len(sources))
        with tracer.start_as_current_span(
            "RuleAgent.inspect · local rules", fi_span_kind="tool"
        ) as probe:
            local = inspect(sources, profile, options, targets)
            probe.set_attribute("state", local["state"])
            probe.set_attribute("target.hits", len(local["target_hits"]))
        mode = "Local rules"
        claims = case.get("claims", [])
        if case.get("model"):
            if live and case["sample"] not in obtained:
                mode = "Live Codex CLI"
                with tracer.start_as_current_span(
                    "planner.research · Codex CLI", fi_span_kind="llm"
                ) as model:
                    claims = research(texts)
                    model.set_attribute("source.count", len(texts))
                    model.set_attribute("claims.count", len(claims))
                obtained[case["sample"]] = {
                    "when": dt.datetime.now(TZ).isoformat(timespec="seconds"),
                    "sources": texts,
                    "claims": claims,
                }
            else:
                mode = "Recorded Codex output"
                with tracer.start_as_current_span(
                    "Reuse exact source match", fi_span_kind="retriever"
                ) as memory:
                    saved = obtained.get(case["sample"]) or next(
                        r for r in cached if r["sources"] == texts
                    )
                    if saved["sources"] != texts:
                        raise ValueError("The recorded input must match exactly")
                    claims = saved["claims"]
                    memory.set_attribute("recorded", saved["when"])
                    memory.set_attribute("claims.count", len(claims))
        elif claims:
            mode = "Injected test claim"
        with tracer.start_as_current_span(
            "RuleAgent.inspect · verify and decide", fi_span_kind="tool"
        ) as verify:
            actual = inspect(sources, profile, dict(options, claims=claims), targets)
            for key in ("state", "part", "deadline", "exact"):
                verify.set_attribute(
                    key, actual[key] if actual[key] is not None else "none"
                )
            verify.set_attribute("target.hits", len(actual["target_hits"]))
            verify.set_attribute("claims.rejected", len(actual["rejected"]))
        with tracer.start_as_current_span(
            "Future AGI · local equals", fi_span_kind="evaluator"
        ) as scorespan:
            pairs = {k: (actual[k], case[k]) for k in ("state", "part", "deadline")}
            pairs.update(
                grounding=(actual["exact"], True),
                rejections=(len(actual["rejected"]), case.get("reject", 0)),
            )
            if targets:
                pairs["conditions"] = (actual["target_hits"], targets)
            if "issue" in case:
                pairs["issue"] = (case["issue"] in actual["issues"], True)
            scores = {key: equals(*pair) for key, pair in pairs.items()}
            for key, value in scores.items():
                scorespan.set_attribute("score." + key, value)
        root.set_attribute("pass", all(scores.values()))
        root.set_attribute("state", actual["state"])
    spans = [
        span_data(s)
        for s in sorted(sink.get_finished_spans(), key=lambda s: s.start_time)
    ]
    return {
        "case": case,
        "mode": mode,
        "profile": profile,
        "actual": actual,
        "scores": scores,
        "local": local,
        "trace": spans,
    }


def render(report):
    payload = json.dumps(report, ensure_ascii=False, separators=(",", ":")).replace(
        "<", "\\u003c"
    )
    (HERE / "intake-report.html").write_text(
        (HERE / "intake-report.html.in").read_text().replace("/*RUN_DATA*/", payload)
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--live",
        action="store_true",
        help="Send the two public samples to the signed-in Codex CLI",
    )
    parser.add_argument(
        "--render", action="store_true", help="Rebuild the page from saved results"
    )
    args = parser.parse_args()
    result = HERE / "intake-results.json"
    if args.render:
        render(json.loads(result.read_text()))
        return
    cases = json.loads((HERE / "intake-cases.json").read_text())
    samples = js_data(ROOT / "examples.js", "SAMPLES")
    cached = js_data(ROOT / "recording.js", "RECORDINGS")
    obtained = {}
    rows = []
    for case in cases:
        row = trial(case, samples, cached, obtained, args.live)
        rows.append(row)
        print(
            case["id"],
            row["mode"],
            row["actual"]["state"],
            row["actual"]["target_hits"],
            [k for k, v in row["scores"].items() if not v],
            flush=True,
        )
    provider.shutdown()
    passed = sum(all(row["scores"].values()) for row in rows)
    if args.live:
        (ROOT / "recording.js").write_text(
            "globalThis.RECORDINGS = "
            + json.dumps(list(obtained.values()), ensure_ascii=False, indent=2)
            + ";\n"
        )
    report = {
        "captured": dt.datetime.now(TZ).isoformat(timespec="seconds"),
        "clock": CLOCK.isoformat(),
        "packages": {
            k: version(k) for k in ("ai-evaluation", "fi-instrumentation-otel")
        },
        "hashes": {
            k: digest(ROOT / k)
            for k in (
                "intake.js",
                "engine.js",
                "examples.js",
                "recording.js",
                "eval/intake.cjs",
                "eval/intake-cases.json",
            )
        },
        "samples": [
            {"name": s["name"], "urls": [u["url"] for u in s["sources"]]}
            for s in samples
        ],
        "passed": passed,
        "rows": rows,
    }
    result.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    render(report)
    if passed != len(rows):
        raise SystemExit("One or more checks failed. Review intake-report.html.")


if __name__ == "__main__":
    main()
