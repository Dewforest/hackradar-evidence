"""Run from the project directory with python3 -B -m unittest -v."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import planner
import radar


class SourceTests(unittest.TestCase):
    def test_quote_gate_drops_fabricated_field(self):
        result = planner.verified_quotes(
            "Teams of 1 to 4.\nSubmit Jan 3.",
            {
                "team": "Teams of 1 to 4.",
                "region": "Anyone worldwide.",
                "submit": "Submit Jan 3.",
                "register": "",
                "requires": "",
            },
        )
        self.assertEqual(
            result,
            {
                "region": None,
                "register": None,
                "team": "Teams of 1 to 4.",
                "submit": "Submit Jan 3.",
                "requires": None,
            },
        )

    def test_source_review_ignores_hidden_scripts(self):
        source = {
            "url": "https://example.org",
            "quote": "Every team",
            "checks": ["1–4", "hidden evidence"],
        }
        html = b"<main>Every <em>team</em> 1-4</main><script>hidden evidence</script>"
        self.assertEqual(radar.check_source(source, lambda _: html)["missing"], [2])
        self.assertEqual(
            radar.check_source(source, lambda _: html)["status"], "changed"
        )

    def test_no_positive_check_when_page_is_unavailable(self):
        def unavailable(_):
            raise TimeoutError

        self.assertEqual(
            radar.check_source({"url": "https://example.org"}, unavailable),
            {"status": "unavailable", "reason": "TimeoutError"},
        )

    def test_only_unique_open_public_devpost_leads(self):
        row = {
            "title": "A &amp; B",
            "open_state": "open",
            "url": "https://new.devpost.com/",
            "prize_amount": "$<span>100</span>",
            "submission_period_dates": "Jan 2027",
            "themes": [],
        }
        names = [
            row,
            row,
            dict(row, url="https://other.devpost.com", invite_only=True),
            dict(row, url="https://old.devpost.com/"),
            dict(row, url="https://new.devpost.com.other.org"),
            dict(row, url="https://close.devpost.com", open_state="closed"),
        ]
        leads = radar.find_leads({"hackathons": names}, ["https://old.devpost.com/"])
        self.assertEqual([lead["name"] for lead in leads], ["A & B"])

    def test_feed_outage_keeps_previous_timestamp_and_marks_error(self):
        with tempfile.TemporaryDirectory() as folder:
            dest = Path(folder) / "snapshot.js"
            dest.write_bytes(radar.DATA.read_bytes())
            old = radar.read_snapshot()
            with (
                patch.object(radar, "DATA", dest),
                patch.object(radar, "download", side_effect=TimeoutError),
                patch.object(
                    radar, "check_source", return_value={"status": "unavailable"}
                ),
            ):
                result = radar.refresh()
                self.assertEqual(result["discovery"]["when"], old["discovery"]["when"])
                self.assertEqual(result["discovery"]["error"], "TimeoutError")
                self.assertEqual(result, radar.read_snapshot())

    def test_catalog_consistency(self):
        data = radar.read_snapshot()
        catalog = json.loads(radar.CATALOG.read_text())
        for current in data["events"]:
            for source in current["sources"]:
                source.pop("review")
        self.assertEqual(data["events"], catalog)


class LoopbackTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.proc = subprocess.Popen(
            [sys.executable, "-B", str(radar.ROOT / "radar.py"), "serve"],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        cls.base = cls.proc.stdout.readline().strip()

    @classmethod
    def tearDownClass(cls):
        cls.proc.terminate()
        cls.proc.communicate(timeout=5)

    def test_static_files_only(self):
        with urlopen(self.base + "/", timeout=3) as response:
            self.assertIn(b"HackRadar", response.read())
        with self.assertRaises(HTTPError) as error:
            urlopen(self.base + "/planner.py", timeout=3)
        error.exception.close()
        self.assertEqual(error.exception.code, 404)

    def test_review_rejects_empty_and_oversized_sources_before_cli(self):
        for sources in ([], [""], [3], ["x" * 3001], ["test"] * 5):
            req = Request(
                self.base + "/research",
                data=json.dumps({"sources": sources}).encode(),
                headers={"Origin": self.base, "X-Radar": "1"},
            )
            with self.assertRaises(HTTPError) as error:
                urlopen(req, timeout=3)
            error.exception.close()
            self.assertEqual(error.exception.code, 400)

    def test_checkpoint_requires_explicit_reader_and_consent(self):
        for request in [
            {"reader": "codex", "pause": True, "brief": {}},
            {"reader": "codex", "consent": "false", "brief": {}, "pause": True},
            {"reader": "unknown", "brief": {}, "pause": False},
            {"reader": "rules", "brief": "file", "pause": True},
        ]:
            req = Request(
                self.base + "/omega",
                data=json.dumps(request).encode(),
                headers={"Origin": self.base, "X-Radar": "1"},
            )
            with self.assertRaises(HTTPError) as error:
                urlopen(req, timeout=3)
            error.exception.close()
            self.assertEqual(error.exception.code, 400)

    def test_origin_and_invalid_event_rejected_before_model_call(self):
        for origin, status in [("https://example.org", 403), (self.base, 400)]:
            req = Request(
                self.base + "/plan",
                data=b'{"event":"unknown"}',
                headers={"Origin": origin, "X-Radar": "1"},
            )
            with self.assertRaises(HTTPError) as error:
                urlopen(req, timeout=3)
            error.exception.close()
            self.assertEqual(error.exception.code, status)


if __name__ == "__main__":
    unittest.main()
