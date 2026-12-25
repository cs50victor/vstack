# Contributing

Define expected behavior before editing. Trace affected paths end to end,
across repositories when needed. Verify assumptions against running code,
logs and current state. Existing patterns can be wrong.

Keep each PR focused. Ship dependent tests, docs, migrations and generated
files together. Split independent work that complicates verification or rollback.

Test through public interfaces. Review the full diff and run project checks.
Use the [PR template](.github/pull_request_template.md) even when drafting
with the CLI. Every PR requires direct, reproducible evidence.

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

## Guides

Follow the guides that apply to your task.

| Task | Guide |
| --- | --- |
| Design a module or change an API | [Architecture](contributing/architecture.md) |
| Implement or review a change | [Code standards](contributing/code-standards.md) |
| Name a file, function or variable | [Naming](contributing/naming.md) |
| Define or clarify a term | [Glossary](contributing/glossary.md) |
| Reproduce a bug or test behavior | [Testing](contributing/testing.md) |
| Measure a performance change | [Performance](contributing/performance.md) |
| Verify a claim | [Required evidence](contributing/evidence.md) |
| Write a PR or respond to review | [Pull requests](contributing/pull-requests.md) |
