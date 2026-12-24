# Contributing

Check related issues, tests and conventions. Define expected behavior.
Explain unresolved tradeoffs and recommend an approach.

Keep tests, docs, migrations and generated files with the change.
Split independent work that complicates verification or rollback.

Reproduce bugs before editing. Add regression tests for uncovered cases.
Test through public interfaces, deriving expected results from
requirements. Review your diff and run project checks.

## Open a pull request

Use one lowercase type and an imperative summary.

`<feat | fix | refactor | perf | doc | docs | test | chore | build | ci | style | revert>: <summary>`

Use these two headings even if tools suggest others.

- `## Why:` Problem, impact and rationale. State what depends on configuration. For material risks, explain recovery and irreversible effects.
- `## Evidence:` Test the change directly. Give reproducible steps and observed results for each claim. Disclose verification gaps separately.

Reply in the original thread with the fix or counterevidence.

## Required evidence

Every PR requires evidence, even if no row applies.

| Change | Include for each applicable change |
| --- | --- |
| UI | Before/after screenshot matrix for every affected state, viewport and theme. After only for new screens. |
| Performance | Baseline, result, delta and units under identical conditions. Include command, workload, environment and run count. |
| Fix | Reproduction steps. Same case fails before and passes after. |
| Behavior or API | Inputs, expected and actual results, including a boundary or failure case. |
| Docs | Rendered page or walkthrough results. |
