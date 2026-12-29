# Resume a rule check

A workshop accepts solo entries. Its first notice gives a signup deadline of 16:00 UTC. A later notice says 17:00 UTC. Which one can you rely on?

[Open the recorded run](https://dewforest.github.io/hackradar-evidence/?lang=en&run=omega#check). Select **Resume recording** and click each conflicting time. The text under the cursor is the source of the finding. The agent leaves the choice to the organizer. A separate condition limits prizes to people who live in the host city.

The workshop is fictional. The [pause](evidence/first.json), [result](evidence/continued.json) and [process log](evidence/processes.txt) come from one run of Future AGI Omega 1.7.0 with Codex CLI. The public page plays those records locally. Changing the text switches to a fresh rules check.

## Run a new case without a model

Use Node.js 22.18 or newer. From the repository root, install the locked dependencies and issue each command separately.

```sh
npm ci --prefix omega --ignore-scripts
node omega/review.mjs --pause-after 1 omega/notice.json
node omega/review.mjs omega/notice.json
node omega/review.mjs omega/notice.json
```

1. The first process reads source 1 and exits with a paused record. You can close the terminal.
2. The second process resumes the same thread. Its progress stream shows new reads for sources 2 and 3. Inspect the final JSON for `decision.state` equal to `conflict`.
3. The last command has no new reads. The sample uses a fixed demo clock so you can compare the JSON byte for byte.

**Try an edit.** Copy [the input](notice.json), change the last 17:00 to 16:00, and run the command on your copy. The thread ID changes and the two deadlines agree. The rule reader and the optional AI reader can identify different conditions. Inspect both before deciding.

**Try your own case.** Use **New event** in the app, add one to four public excerpts, then **Export evidence**. Replace `omega/notice.json` above with the path to that file. The runner ignores any old decision and checkboxes. A live clock advances while a review is paused.

## Review from the local app

Follow the [Python setup](../README.md#run-live) and install the Node dependencies above. In **Rule check**, choose **Review in stages → Use local rules**. For two or more excerpts, the first click saves source 1 and exits. **Resume review** starts a new process. After a server restart you can load the same input with the same settings and run the same reader to recover its work.

**Optional AI review** uses a signed-in Codex CLI, Python 3 and account quota. Choose **Approve Codex review** in the local app, or add `--ai` to every command in the sequence. Each new excerpt goes to the model separately. Only use public material. Model output can vary on new runs. If access fails, fix the setup and retry to reuse completed tasks.

## What Omega saves

[review.mjs](review.mjs) runs an Omega `entrypoint`. One durable task reads an excerpt, another checks the quotations against that excerpt, and `interrupt` marks the boundary between sources. The file journal in `omega/.runs/` stores local input and intermediate results. It is excluded from Git. To forget a run, remove the corresponding thread file when no process is using it. The browser's **Save locally** feature stores excerpts separately.

The thread ID depends on the normalized request, reader, code and dependency lock. In the app, changing availability or switching from signup to submission recalculates the verdict using the same evidence. An edit to a source invalidates the review. A retry can reuse finished tasks. A model call interrupted before its result reaches the journal may need to run again.

Run `npm test --prefix omega` to test process termination, recovery, changed inputs and citation checks with local fixtures. The tests require no model account.
