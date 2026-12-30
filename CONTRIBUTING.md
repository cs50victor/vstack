# Contributing

Define expected behavior before editing. Trace affected paths end to end,
across repositories when needed. Verify assumptions against running code,
logs and current state. Existing patterns can be wrong.

Follow the [code standards](contributing/code-standards.md) when designing,
implementing or reviewing a change.

## Working with agents

- Use the `investigation` skill for every task. Run every Bash command in tmux.
  Preserve output and exit status.
- Decide reversible implementation details independently. Verify the premise
  even when the request is explicit. Proceed when the intended behavior is clear
  and the evidence supports it.
- If intent is unclear or evidence conflicts, stop. Briefly state the decision,
  options, consequences and recommendation. Wait for confirmation.
- Push back on incorrect, unsafe or unnecessarily complex advice. End consequential
  objections with the risk in bold uppercase. Explain it once with a concrete example,
  then honor an informed choice within safety and permission limits.
- Change your assessment only for new evidence or a stronger argument.
  Explain what changed your mind. Keep replies understandable without the thread.

## Pull requests

Keep each PR focused. Ship dependent tests, docs, migrations and generated
files together. Split independent work that complicates verification or rollback.
For stacked PRs, give the merge order and a check for each step.

Run project checks and review the full diff. Use the [PR template](.github/pull_request_template.md)
even with the CLI. Every PR requires [direct, reproducible evidence](contributing/evidence.md).

Once a PR is open, push new commits. Do not amend, rebase or force-push, so
reviewers can see what changed since their last review. To update a branch,
merge its base into it. Squash merging keeps the default branch history clean.

Verify review comments against the current revision. Reply in the original
thread with the fix or counterevidence.
