"""HackRadar reads public event sources, checks evidence and builds a portable snapshot."""

import argparse
import concurrent.futures
import datetime as dt
import io
import json
import logging
import re
import subprocess
import threading
import unicodedata
import webbrowser
from html.parser import HTMLParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "snapshot.js"
CATALOG = ROOT / "catalog.json"
PREFIX = "globalThis.RADAR = "
FEED = "https://devpost.com/api/hackathons?status[]=open&challenge_type[]=online&per_page=24"
ZONE = dt.timezone(dt.timedelta(hours=8))


class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "svg", "noscript"):
            self.skip += 1

    def handle_endtag(self, tag):
        if tag in ("script", "style", "svg", "noscript"):
            self.skip = max(0, self.skip - 1)

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def plain(value):
    doc = Document()
    doc.feed(value)
    return " ".join(" ".join(doc.parts).split())


def tokens(value):
    text = unicodedata.normalize("NFKC", value).casefold()
    return re.sub(r"[\s`\u200b]", "", text.translate(str.maketrans("–−—", "---")))


def download(url):
    # Only reviewed, shipped URLs are passed to this function.
    import requests

    with requests.get(
        url,
        stream=True,
        timeout=(6, 15),
        headers={"User-Agent": "HackRadar/1.0 (public competition calendar)"},
    ) as r:
        r.raise_for_status()
        data = bytearray()
        for chunk in r.iter_content(65536):
            data.extend(chunk)
            if len(data) > 6_000_000:
                raise ValueError("source too large")
        return bytes(data)


def check_source(src, fetch=download):
    try:
        raw = fetch(src["url"])
        if src["url"].endswith(".pdf"):
            from pdfminer.high_level import extract_text

            logging.getLogger("pdfminer").setLevel(logging.ERROR)
            from pdfminer.psexceptions import PSException

            try:
                source = extract_text(io.BytesIO(raw), maxpages=12)
            except PSException as exc:
                return {"status": "unavailable", "reason": error_type(exc)}
        else:
            source = plain(raw.decode("utf-8", "replace"))
        body = tokens(source)
        checks = [src["quote"], *src["checks"]]
        missing = [i for i, text in enumerate(checks) if tokens(text) not in body]
        return {
            "status": "changed" if missing else "matched",
            "missing": missing,
            "total": len(checks),
        }
    except (OSError, ValueError, ImportError) as exc:
        # Failed reads never count as evidence. Keep only a non-sensitive status in the public file.
        return {"status": "unavailable", "reason": error_type(exc)}


def error_type(exc):
    status = getattr(getattr(exc, "response", None), "status_code", None)
    return f"HTTP {status}" if status else type(exc).__name__


def find_leads(feed, skip_urls):
    leads = []
    seen = {urlsplit(u).hostname for u in skip_urls}
    for entry in feed["hackathons"]:
        link = urlsplit(entry["url"])
        host = link.hostname or ""
        if (
            entry["open_state"] != "open"
            or entry.get("invite_only")
            or link.scheme != "https"
            or not re.fullmatch(r"[a-z0-9-]+\.devpost\.com", host)
            or host in seen
        ):
            continue
        seen.add(host)
        leads.append(
            {
                "name": plain(entry["title"])[:110],
                "url": f"https://{host}/",
                "period": entry["submission_period_dates"],
                "prize": plain(entry["prize_amount"] or ""),
                "tags": [t["name"] for t in entry["themes"]][:3],
            }
        )
    return leads


def read_snapshot():
    return json.loads(
        DATA.read_text(encoding="utf-8").removeprefix(PREFIX).strip().removesuffix(";")
    )


def refresh():
    events = json.loads(CATALOG.read_text(encoding="utf-8"))
    sources = [s for e in events for s in e["sources"]]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        feed = pool.submit(download, FEED)
        checks = list(pool.map(check_source, sources))
    for src, result in zip(sources, checks):
        src["review"] = result
    stamp = dt.datetime.now(ZONE).isoformat(timespec="seconds")
    try:
        leads = find_leads(json.loads(feed.result()), [e["url"] for e in events])
        if not leads:
            raise ValueError("Devpost returned no open leads")
        discovery = {"leads": leads, "when": stamp}
    except (OSError, ValueError, TypeError, KeyError, ImportError) as exc:
        discovery = (
            read_snapshot()["discovery"]
            if DATA.exists()
            else {"leads": [], "when": None}
        )
        discovery["error"] = error_type(exc)
    snapshot = {"events": events, "when": stamp, "discovery": discovery}
    tmp = DATA.with_suffix(".tmp")
    tmp.write_text(
        PREFIX + json.dumps(snapshot, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    tmp.replace(DATA)
    return snapshot


def omega_review(request):
    if not isinstance(request, dict) or request.get("reader") not in ("rules", "codex"):
        raise ValueError("Choose a reader.")
    if request["reader"] == "codex" and request.get("consent") is not True:
        raise ValueError("Confirm that these excerpts may be sent to Codex.")
    if not isinstance(request.get("pause"), bool) or not isinstance(
        request.get("brief"), dict
    ):
        raise TypeError("Supply a review and a pause setting.")
    # Fixed executable and entrypoint. Only JSON crosses stdin. The checker validates
    # the brief before a model or the local checkpoint store can see it.
    process = subprocess.run(
        ["node", "omega/bridge.mjs"],
        cwd=ROOT,
        input=json.dumps(request).encode(),
        capture_output=True,
        check=True,
        timeout=860,
    )
    return json.loads(process.stdout)


def serve(port, launch, daily):
    lock = threading.Lock()
    assets = {
        "index.html": "text/html",
        "app.css": "text/css",
        "engine.js": "text/javascript",
        "app.js": "text/javascript",
        "snapshot.js": "text/javascript",
        "plans.js": "text/javascript",
        "examples.js": "text/javascript",
        "recording.js": "text/javascript",
        "intake.js": "text/javascript",
        "omega/trial.js": "text/javascript",
        "stages.js": "text/javascript",
        "omega/evidence/first.json": "application/json",
        "omega/evidence/continued.json": "application/json",
        "check.js": "text/javascript",
        "check.css": "text/css",
        "eval/report.html": "text/html",
        "eval/intake-report.html": "text/html",
        "eval/intake-results.json": "application/json",
        "eval/results.json": "application/json",
    }

    class Handler(BaseHTTPRequestHandler):
        def send_content(self, data, mime, status=200):
            self.send_response(status)
            self.send_header("Content-Type", mime + "; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header(
                "Content-Security-Policy",
                "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"
                if self.path in ("/eval/report.html", "/eval/intake-report.html")
                else "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
            )
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            path = urlsplit(self.path).path[1:] or "index.html"
            if path not in assets or self.headers.get("Host") != host:
                return self.send_error(404)
            self.send_content((ROOT / path).read_bytes(), assets[path])

        def do_POST(self):
            if (
                self.headers.get("Host") != host
                or self.headers.get("Origin") != origin
                or self.headers.get("X-Radar") != "1"
                or self.path
                not in ("/refresh", "/plan", "/review", "/research", "/omega")
            ):
                return self.send_error(403)
            if not lock.acquire(blocking=False):
                return self.send_error(409)
            try:
                if self.path == "/refresh":
                    result = refresh()
                else:
                    from planner import inspect_rules, propose, research

                    size = int(self.headers["Content-Length"])
                    if not 0 < size <= 50000:
                        return self.send_error(400)
                    profile = json.loads(self.rfile.read(size))
                    if self.path == "/omega":
                        result = omega_review(profile)
                    elif self.path == "/research":
                        sources = profile["sources"]
                        if not (
                            isinstance(sources, list)
                            and 1 <= len(sources) <= 4
                            and all(
                                isinstance(s, str) and len(s) <= 3000 for s in sources
                            )
                            and any(s.strip() for s in sources)
                        ):
                            return self.send_error(400)
                        result = research(sources)
                    elif self.path == "/review":
                        source = profile["excerpt"]
                        if (
                            not isinstance(source, str)
                            or not 30 <= len(source) <= 10000
                        ):
                            return self.send_error(400)
                        result = inspect_rules(source)
                    else:
                        events = json.loads(CATALOG.read_text(encoding="utf-8"))
                        event = next(e for e in events if e["id"] == profile["event"])
                        hours, team, focus = (
                            int(profile["hours"]),
                            int(profile["team"]),
                            profile["focus"],
                        )
                        if not (
                            1 <= hours <= 168
                            and 1 <= team <= 6
                            and focus in ("Agent", "Web", "Infra")
                        ):
                            return self.send_error(400)
                        result = propose([event], hours, focus, team)[event["id"]]
                self.send_content(json.dumps(result).encode(), "application/json")
            except (StopIteration, ValueError, KeyError, TypeError):
                self.send_error(400)
            except (OSError, RuntimeError, subprocess.SubprocessError) as exc:
                logging.getLogger(__name__).exception("Action failed")
                self.send_content(
                    json.dumps({"error": error_type(exc)}).encode(),
                    "application/json",
                    502,
                )
            finally:
                lock.release()

    with ThreadingHTTPServer(("127.0.0.1", port), Handler) as httpd:
        host = f"127.0.0.1:{httpd.server_port}"
        origin = "http://" + host
        print(origin, flush=True)
        if daily:

            def update_each_day():
                while True:
                    today = dt.datetime.now(ZONE)
                    if read_snapshot()["when"][:10] != today.date().isoformat():
                        with lock:
                            refresh()
                    midnight = dt.datetime.combine(
                        today.date() + dt.timedelta(days=1), dt.time.min, tzinfo=ZONE
                    )
                    threading.Event().wait(
                        max(1, (midnight - dt.datetime.now(ZONE)).total_seconds())
                    )

            threading.Thread(target=update_each_day, daemon=True).start()
        if launch:
            webbrowser.open(origin)
        httpd.serve_forever()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["refresh", "serve"])
    parser.add_argument("--port", type=int, default=0)
    parser.add_argument(
        "--daily", action="store_true", help="Refresh each Beijing day while running"
    )
    parser.add_argument("--open", action="store_true")
    args = parser.parse_args()
    if args.action == "serve":
        serve(args.port, args.open, args.daily)
    else:
        data = refresh()
        print(
            "Checked",
            data["when"],
            "·",
            len(data["discovery"]["leads"]),
            "Devpost leads",
            data["discovery"].get("error", ""),
        )
        for e in data["events"]:
            print(e["id"], [r["review"] for r in e["sources"]])
