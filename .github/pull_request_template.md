<!-- Title: <feat|fix|refactor|perf|doc|docs|test|chore|build|ci|style|revert>: <imperative summary> -->

## Why:

<!-- Who is affected, what changes and why? Note configuration dependencies.
For material risks, explain recovery and irreversible effects. -->

## Evidence:

<!--
Every PR requires reproducible steps and observed results. Explain any gaps.

For contract changes, name the callers, where you looked and how each migrates.
If keeping the old behavior, what would break without it?

For control flow, architecture or ownership changes, diagram the affected
paths or responsibilities in Mermaid. Run `mmdc -i flow.mmd -o flow.png`
and inspect the PNG. Attach it here and verify it renders after publishing.
With GitHub CLI, put `![Description](./flow.png)` in pr.md beside the PNG.
Use `gh pr create --body-file pr.md --attach flow.png` or upload manually.

For visual changes, copy this table outside the comment. Add a screenshot
for every affected state, viewport and theme. Omit Before for new screens.

| State | Viewport / theme | Before | After |
| --- | --- | --- | --- |
| Empty | Mobile / dark | | |

For performance, compare identical conditions. Give the command, workload, environment and run count.

| Metric (units) | Before | After | Difference |
| --- | --- | --- | --- |
| p95 latency (ms) | | | |

For a fix, show the same case failing before and passing after.
For behavior or API changes, show inputs, expected and actual results, and an edge case.
For docs, link the rendered page or show the result of following the instructions.

Check only what you verified.
-->

checks
- [ ] Traced affected callers and dependencies end to end.
- [ ] Checked existing implementations and available libraries.
- [ ] Verified claims against actual behavior.
- [ ] Reviewed the complete diff.
