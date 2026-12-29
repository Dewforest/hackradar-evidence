# HackRadar

**Can I enter this hackathon before I spend my weekend building?** Paste the rules, follow each finding back to its source, and see which deadline or missing condition matters for your team.

[Try the interactive checker](https://dewforest.github.io/hackradar-evidence/?lang=en#check) · [Watch the demo](https://dewforest.github.io/hackradar-evidence/HackRadar.mp4) · [Inspect the intake trace](https://dewforest.github.io/hackradar-evidence/eval/intake-report.html#P6) · [Read the six slides](https://dewforest.github.io/hackradar-evidence/HackRadar.pdf) · [Submission](SUBMISSION.md) · [中文](使用说明.md)

![HackRadar compares three public sources and asks the participant to verify the conditions](preview.jpg)

## Try it in one minute

**[Resume a paused review](https://dewforest.github.io/hackradar-evidence/?lang=en&run=omega#check)** to see what happens when two workshop notices disagree. The first reader process stopped after one source. Select **Resume recording**, then click the conflicting times to inspect the exact text. **Run details** links both saved results. This example replays a real Future AGI Omega and Codex run on fictional input. To test a fresh case or restart the process yourself, see the [Omega instructions](omega/README.md).

Open [index.html](index.html) in a browser and choose **Rule check**. The static app runs from disk. It includes saved examples and accepts new excerpts without an account.

1. **Trace a deadline.** On FrontierOR, click **Submit** in Evidence. The original sentence is selected. The signup and submission cutoffs are a month apart. Check the age, prize track and team-formation prompts for a fictional qualifying profile. Toggle **Registered** to change the next action.
2. **Test the AI contribution.** Load **Beyond the Prompt**. Select **Rules only** and **Restore AI**. The recorded Codex review finds an age floor and a prize-specific residency rule the local parser missed. The dates are still missing, so HackRadar holds the decision.
3. **Break a rule.** Load **Simulation · Time conflict**. In S2, change the hour from 01 to 00. The two sign-up times now map to the same instant. Change the solo profile to two people to resolve the remaining team-size issue.
4. **Bring a new event.** Select **New event**, or choose **Check** on a Discover lead. Paste public text from up to four sources, optionally add HTTPS links, and enter your own build estimate. Export the findings as JSON or save the excerpts in this browser.

Sample decisions use a labelled demo clock. The Omega example starts on December 29, 2026. The other samples start on December 27. Select the clock to switch to today. New events and reopened personal checks use the live clock. Displayed deadlines use UTC+8. The input year and time zone matter.

## Run live

The local server runs on Python 3.12. The optional retrieval tools use requests and pdfminer.six. In a checkout, run the following from the repository root.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -B radar.py serve --open
```

The server binds to a loopback address and prints its URL. Stop it with Ctrl+C. On macOS, [启动.command](启动.command) also enables daily refresh while the process is running. For a single refresh use `.venv/bin/python -B radar.py refresh`. A refresh replaces [snapshot.js](snapshot.js) with the latest source checks.

**Live AI review** requires an installed, signed-in Codex CLI supporting `codex exec`, structured output and the sandbox flags in [planner.py](planner.py). Open **Rule check → New event**, add public excerpts, then select **Ask Codex to review → Send to Codex**. Approval uses account quota. Only the excerpts are sent for this action. Keep personal details and secrets out of them. An unavailable CLI leaves the local checks accessible and displays the failure. No personal model action runs on page load.

The static page clearly labels recorded AI output. When the text changes, the browser drops that review and any previous confirmations. A fresh AI run on arbitrary text needs the local service. **Save locally** stores the event name, links, excerpts, registration flag and effort estimate in browser storage. Reopening a check recalculates the result and asks for confirmation again.

## How a decision is made

| Step | What happens |
| --- | --- |
| Find | The shortlist starts with five editorial entries. Discover uses a page of public [Devpost listings](https://devpost.com/hackathons?status=open). A lead can open the checker with its name and source URL. |
| Read | [RuleAgent](intake.js) extracts labelled dates, team limits and selected constraints. An optional Codex pass proposes source-specific evidence and human questions. |
| Verify | A model quote must occur verbatim in its cited input. The browser calculates the instant and checks the role separately. An unfamiliar role can enter the decision only after explicit confirmation. Conflicting dates, missing evidence or unsupported model claims block a positive screen. |
| Decide | [Engine.decide](engine.js) checks the profile, registration status, effort, time and KVM prerequisites against the supported rules. A missing condition can produce a draft question. The participant controls what to send. |
| Plan | Each editorial entry includes a bilingual prototype plan. An approved CLI call can replace it for that session using the public brief, team, hours and topic. Bookmarks, registration flags and calendar export stay local. |

**Boundaries.** Pasted links are references. The app checks supplied text and never fetches arbitrary user URLs. The local parser targets short English or Chinese clauses with a full year, time and explicit zone. It handles numeric offsets, standard fixed labels such as EST, Beijing time and Paris civil time. Ambiguous IST or CST and repeated or missing Paris hours need clarification. Unrecognized wording can be missed. A matching excerpt establishes provenance, while the participant must verify meaning, authenticity, eligibility and any omitted rules with the organizer. HackRadar never registers a person, sends a message or submits a project.

## What we measured with Future AGI

| Suite | Recorded result | Inspect |
| --- | --- | --- |
| New rules | 18/18 scenarios passed 99 local checks. Six use public excerpts, twelve are synthetic. Two runs made actual Codex calls. | [P6 trace](https://dewforest.github.io/hackradar-evidence/eval/intake-report.html#P6) · [screenshot](eval/intake.png) · [raw spans](eval/intake-results.json) |
| Original shortlist | 5/16 for the submission-only baseline, 15/16 before the evidence fix, 16/16 after. | [S4 comparison](https://dewforest.github.io/hackradar-evidence/eval/report.html#S4) · [full planning trace](eval/trace.png) · [raw spans](eval/results.json) |

The **S4** failure came from an empty source list passing an all-sources test. The fix requires a source and checks every review status. The **P6** probe showed why AI review matters. Local rules found neither targeted condition in the new excerpt. Codex located both. The decision stayed on hold because the excerpt contained no deadlines.

These are small, hand-labelled regression sets. P6 checks two target terms in grounded condition excerpts. It does not estimate overall extraction accuracy. The included screenshots show our offline viewer rendering actual Future AGI SDK spans and local equality scores. The exporter keeps them in memory until the evaluation writes JSON. [Evaluation guide](eval/README.md) includes replay commands, the optional live run and the timezone fault injections.

Run the application tests without a model or network connection using Node 22 and Python 3.12.

```sh
node --test engine.test.cjs intake.test.cjs
.venv/bin/python -B -m unittest -v
```

## Public evidence and credits

The December 27, 2026 examples use short excerpts from [FrontierOR signup](https://frontieror-challenge.com/getting-started), [Stage 1 documentation](https://frontieror-challenge.com/docs), [FAQ](https://frontieror-challenge.com/faq), [AI Community Days](https://aicommunitydays.ai/hackathon) and [Beyond the Prompt](https://www.fundexglobal.vc/hackathon). Weekend Lab is fictional. The five editorial entries and their source links live in [catalog.json](catalog.json). The bundled snapshot matched seven of nine source checks. The automated reader received an HTTP 403 from Cognizant and could not verify the dynamically displayed ModelScope time. Both remain flagged.

Built for [Future AGI Hacks](https://spaces.geekroom.co.in/hackathons/future-agi-hacks), Track 05. The [participant guide](https://spaces.geekroom.co.in/images/programs/future-agi-hacks/participant-guide.pdf) describes the evaluation evidence. Codex assisted with implementation, tests, proposals and writing. The original code is [MIT licensed](LICENSE). Trademarks, linked sites and quoted rules remain with their respective owners.
