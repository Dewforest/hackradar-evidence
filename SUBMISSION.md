# HackRadar · Can I enter?

**Future AGI Hacks · Research and knowledge work**

[Interactive app](https://dewforest.github.io/hackradar-evidence/?lang=en#check) · [Demo video](https://dewforest.github.io/hackradar-evidence/HackRadar.mp4) · [GitHub and setup](https://github.com/Dewforest/hackradar-evidence) · [Trace and scores](https://dewforest.github.io/hackradar-evidence/eval/intake-report.html#P6)

## The problem

A developer has one weekend to build. The listing still says open, but signup and submission can have different cutoffs. A team might qualify to participate while missing a residency condition for prizes. The cost of learning this late is a weekend of work.

## The agent

HackRadar turns public rules into a decision that a participant can check. Start with a listing or paste excerpts from up to four sources. The agent identifies deadlines and conditions, asks for evidence that would change the decision and shows the exact supporting text. It uses the participant’s team size, available hours, hardware and signup status to select the next action. It can draft a clarification or export an evidence record. The participant decides whether to register.

Try **Beyond the Prompt** in the sample menu. Switch between **Rules only** and **Restore AI**. The recorded AI review catches both the age floor and a prize-specific residency condition. Missing dates still block a recommendation. The video also shows a fresh, approved Codex CLI call from a blank event.

For an independent check, open **Simulation · Time conflict**. In source S2, change the hour from 01 to 00. Both deadlines now refer to the same instant. The team-size warning remains until you change the profile from one person to two. This works directly on the public site. To ask the model about new excerpts, use the [local setup](https://github.com/Dewforest/hackradar-evidence#run-live).

## How we prevent unsupported claims

Every AI quote must match its own source verbatim. A separate parser calculates timestamps and compares instants across time zones. An unfamiliar deadline role needs human confirmation. Conflicts, unsupported model claims and missing cutoffs hold the decision. Editing the input clears the prior review. A positive result covers the supplied conditions, so the participant still checks the full organizer terms.

## What survives a restart

In the [interactive replay](https://dewforest.github.io/hackradar-evidence/?lang=en&run=omega#check), a workshop gives two signup times an hour apart. The first process reads one notice, saves its verified findings in Future AGI Omega and exits. A second process reads the other two, catches the conflict and surfaces a residency condition for prizes. A third invocation returns the identical JSON without another model call. [Compare the three processes](omega/evidence/processes.txt) or [repeat the test on a new case](omega/README.md). The public replay uses a recorded run with fictional inputs. The original walkthrough covers rule checks and evaluation.

## What changed during evaluation

The first shortlist engine accepted an empty evidence list. We found it by removing every source in a test case. Requiring a nonempty source list improved the same 16-case regression set from 15 to 16 correct decisions. The new intake suite passed 18 scenarios with 99 local equality checks, including fabricated evidence and mixed time zones. These are targeted checks on six public-excerpt scenarios and twelve synthetic probes.

The screenshots below show our local viewer rendering captured Future AGI instrumentation and evaluation data. Two intake traces include signed-in CLI calls. The other cases use deterministic rules, saved output or explicit fault injections.

[Full intake trace and scores](https://dewforest.github.io/hackradar-evidence/eval/intake.png) · [Planning trace](https://dewforest.github.io/hackradar-evidence/eval/trace.png) · [Before the fix](https://dewforest.github.io/hackradar-evidence/eval/missing-before.png) · [After the fix](https://dewforest.github.io/hackradar-evidence/eval/missing-after.png)

**Stack** — JavaScript, Python, Node.js, requests, pdfminer.six, Codex CLI, Future AGI Omega, TraceAI instrumentation, local AI evaluation and OpenTelemetry.

**Disclosure** — Codex assisted with implementation, testing, writing and project proposals. The public app can run from disk. Live model calls need an approved local CLI session.
