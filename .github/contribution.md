# Contributing

Check existing issues, tests and conventions. Define the expected behavior.
Surface unresolved tradeoffs with a recommendation.

Keep each PR independently verifiable and reversible. Include dependent
tests, migrations and docs. Run the relevant checks. Cover failure modes
and boundaries. Reproduce bugs before editing and add regression tests
where practical.

## Open a pull request

Use a lowercase type and an imperative summary.

```text
<feat|fix|refactor|perf|doc|docs|test|chore|build|ci|style|revert>: <summary>
```

Include both headings, even via CLI or agent.

- `## Why:` Problem, impact and rationale. Include material risks and rollback steps.
- `## Evidence:` Pair each claim with a check and observed result. Disclose gaps and causes.

Reply in the original review thread with the fix or counterevidence.

## Choose evidence for the change

| Change | Required evidence |
| --- | --- |
| UI | Before/after screenshot matrix covering every affected state, viewport and theme. After only for new screens. |
| Performance | Baseline, result, delta and units under identical conditions. Include command, workload, environment and run count. |
| Fix | Reproduction steps. Same case fails before and passes after. |
| Behavior or API | Inputs, expected and actual results, including a boundary or failure case. |
| Docs | Rendered page or results from following the instructions. |
