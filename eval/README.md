# HackRadar evaluation guide

## Evidence intake

Open the [offline intake viewer](./intake-report.html#P6). Each case has a trace ID, timings, span attributes and scores. The [raw output](./intake-results.json) includes the input fixture hashes and citation offsets into the exact source text. [examples.js](../examples.js) holds public excerpts and one explicitly synthetic example. [recording.js](../recording.js) holds the public inputs and CLI outputs used for offline playback.

The new suite is separate from the original 16 cases below. It has **18 scenarios, 99 local equality evaluations and 193 spans** in the bundled run. Three FrontierOR profiles, two AI Community Days profiles and a Beyond the Prompt excerpt account for the six public scenarios. The other twelve are synthetic cases. Each scenario checks the state, action, cutoff, presence of every displayed quote in its own source and count of rejected model claims. Selected scenarios check specific issues or target terms too. Every check must pass for a scenario to pass.

- **P1** and **P6** include a real Codex CLI call on the public text, wrapped by a Future AGI instrumentation span. P2 and P3 reuse the exact P1 input. A local rules pass and a second pass with the model candidates run through the same browser code in Node.
- **P6** uses a new event outside the editorial catalog. The local parser extracted neither target condition. Both target terms appeared in cited condition excerpts after the AI review. This measures term coverage in selected quotes. It leaves the correctness of the generated questions and the completeness of the original page to human review.
- **X1** and **X2** contrast a one-hour conflict with two representations of one instant. **X5** and **X6** inject a fabricated quote and a mislabelled date. **X8** and **X9** exercise an unfamiliar label before and after human confirmation. These four model-shaped cases use synthetic candidates.

Use the environment in **Run locally** below. From a disposable copy of the repository root, run the following commands independently. Both full runs replace the intake results and HTML. The default run reuses saved public model output. It requires no login or network access. The live option replaces the saved recordings too and uses account quota for two CLI calls. A fresh run can return different questions and scores.

```sh
# Offline replay of all 18 cases
env -i PATH="$PATH" HOME="$PWD/.eval-env" .eval-env/bin/python -B eval/intake.py

# Optional fresh model calls on public P1 and P6
env -i PATH="$PATH" HOME="$HOME" .eval-env/bin/python -B eval/intake.py --live

# Rebuild the standalone page from the current saved run
.eval-env/bin/python -B eval/intake.py --render
```

Both suites use the same Future AGI SDK and OpenTelemetry in-memory exporter. The default replay reads saved outputs and does not create a new LLM span. The [screenshot](./intake.png) captures the bundled live run. No trace data was uploaded.

## Original decision replay

[Open the offline report](./report.html) in a browser. Start at [F1](./report.html#F1) to inspect a full run, then choose [S4](./report.html#S4) and switch between the original and corrected traces. Expand a span for its recorded attributes, ID and timing. The file embeds its data and has no external scripts or assets.

## What changed

In **S4**, we deliberately removed all sources from a copy of the Sentry event. JavaScript's `every()` returned true for an empty array. The original rule recommended the event even though there was no evidence. The new rule requires at least one source and a match on every recorded source. S4 now returns `check`. This was a fault injection, with both versions executed against the same input.

| Fit decision on the original 16 cases | Matches |
| --- | ---: |
| Recommend if the submission deadline is in the future | 5/16 |
| Always hold, included to show class balance | 12/16 |
| Original engine | 15/16 |
| Current engine | 16/16 |

The cases were hand-labelled to probe boundaries. Four profiles should pass the first screen, and 12 should be held. The current engine also matched 16/16 detailed states, 16/16 conflict types, 16/16 registration versus submission targets and 6/6 explicit cutoff times. The 16-case run contains 86 real local Future AGI equality evaluations. Each case contributes one binary decision to each method's headline score.

A fit describes the profile checks available in the app. It leaves regional terms, organizer approval and other obligations to the entrant. F1 can fit and still surface a tool-policy warning. The [event FAQ](https://spaces.geekroom.co.in/hackathons/future-agi-hacks) requires Future AGI use, while the [participant guide](https://spaces.geekroom.co.in/images/programs/future-agi-hacks/participant-guide.pdf) describes tracing and evaluation as bonus work. The app keeps both statements visible.

### Clock and evidence

- The default test clock is 2026-12-27 20:00 UTC+8. The default builder works solo with 24 project hours, no KVM host and no prior registration. Cases override the relevant inputs. Hitting a cutoff exactly closes that window.
- The frozen fixture in [evidence.json](./evidence.json) contains decision fields and review statuses from a Dec 27 snapshot. It stays independent of later refreshes. A failed quote check can mean a dynamically rendered page. W1 uses a saved HTTP 403 result.
- **G1–G4 simulate a timezone error.** An early snapshot assigned Beijing time to a 16:00 listing. We kept that error to exercise contradictory cutoffs. These dates are test inputs. Consult the [organizer's schedule](https://zero-to-sglang.datawhale.cc/ch/hackathon/) and [registration page](https://www.modelscope.cn/events/451) for the event.
- [G5](./report.html#G5) is a separate check added after the main replay. It supplies January 4, 2027 at 16:00 UTC and January 5 at 00:00 Beijing time. The engine recognizes **one instant** and reports no date conflict. We retain the inconclusive source review, so the profile still requires a manual check. G5 contributes zero cases to the original denominator.

## Run locally

Use Node.js 22 and Python 3.12 from the HackRadar project root. Dependency installation needs package access. Use a copy to keep the bundled traces intact because a replay overwrites `eval/results.json` and `eval/report.html`.

```sh
python3.12 -m venv .eval-env
.eval-env/bin/python -m pip install -r requirements-eval.txt
env -i PATH="$PATH" HOME="$PWD/.eval-env" .eval-env/bin/python -B eval/run.py
```

The default run uses the installed packages and local fixtures. It makes no model call and needs no API key. Python blocks socket connections, DNS lookups and datagrams during evaluation. The Node bridge invokes the same [Engine.decide](../engine.js) as the app. Future AGI's `FITracer` and `SimpleSpanProcessor` send spans into an OpenTelemetry in-memory exporter. Each `fi.evals.evaluate("equals", engine="local")` call contributes a nested evaluation span. The JSON retains span IDs, parent IDs, timings and score attributes. Traces stay local.

The packaged F1 trace includes **one real, optional Codex CLI proposal** using the public Future AGI brief and a fictional builder profile. To generate a new proposal with a signed-in CLI, run the following command only if you want to use that account's quota.

```sh
env -i PATH="$PATH" HOME="$HOME" .eval-env/bin/python -B eval/run.py --plan
```

The CLI runs separately from the local evaluator. The plan span records elapsed wall time for the CLI and the proposed title. The model's suggested tests are ideas and have no effect on the fixed labels or scores. The following commands support inspection and reproduction in a disposable project copy.

```sh
# Rebuild the page from existing results without repeating the decisions.
.eval-env/bin/python -B eval/run.py --render

# Reconstruct the single-line pre-fix version and check its hash before running.
.eval-env/bin/python -B - <<'PY'
from pathlib import Path
import hashlib, json
old = Path('engine.js').read_bytes().replace(b'e.sources.length>0 && ', b'', 1)
assert hashlib.sha256(old).hexdigest() == json.loads(Path('eval/before.json').read_text())['engine_sha256']
Path('.eval-env/before.cjs').write_bytes(old)
PY
env -i PATH="$PATH" HOME="$PWD/.eval-env" .eval-env/bin/python -B eval/run.py --record-before .eval-env/before.cjs
env -i PATH="$PATH" HOME="$PWD/.eval-env" .eval-env/bin/python -B eval/run.py
```

[before.json](./before.json) stores the pre-fix summary and the full failing trace. [results.json](./results.json) includes the current rows, G5 and the reference run. Fixture hashes cover the cases, bridge and frozen event inputs. Explanatory notes added later are excluded. Times include Node startup, CLI execution when requested and first-use evaluation initialization. They are diagnostic timings for this run.

These checks measure deterministic decision behavior on known scenarios. They do not measure discovery recall, source extraction quality, proposal quality or acceptance rates on future events.
