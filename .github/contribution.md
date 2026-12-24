# Contributing

Check related issues, tests and conventions. Define expected behavior.
Explain unresolved tradeoffs and recommend an approach.

Keep tests, docs, migrations and generated files with the change.
Split independent work that complicates verification or rollback.

Reproduce bugs before editing. Add regression tests for uncovered cases.
Test through public interfaces, deriving expected results from
requirements. Review your diff and run project checks.

## Open a pull request

Write titles as `type: imperative summary`.

`feat fix refactor perf doc docs test chore build ci style revert`

Use these two headings even if tools suggest others.

- `## Why:` Problem, impact and rationale. State what depends on configuration. For material risks, explain recovery and irreversible effects.
- `## Evidence:` Pair claims with reproducible checks and observed results. Label simulations and explain verification gaps.

Reply in the original thread with the fix or counterevidence.

## Choose evidence for the change

| Change | Include all that apply |
| --- | --- |
| UI | Before/after screenshot matrix for every affected state, viewport and theme. After only for new screens. |
| Performance | Baseline, result, delta and units under identical conditions. Include command, workload, environment and run count. |
| Fix | Reproduction steps. Same case fails before and passes after. |
| Behavior or API | Inputs, expected and actual results, including a boundary or failure case. |
| Docs | Rendered page or walkthrough results. |
