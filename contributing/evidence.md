# Required evidence

Every PR requires evidence, even if no row applies. Test the change directly.
Give reproducible steps and observed results for each claim. Disclose
verification gaps separately.
Distinguish observations from inferences in diagnoses and conclusions.
Name the blocker and its impact for any check you could not complete.

| Change | What to show |
| --- | --- |
| Control flow, architecture or ownership | A rendered Mermaid diagram showing the changed paths or responsibilities. |
| UI | Before/after screenshot matrix for every affected state, viewport and theme. After only for new screens. |
| Performance | [Benchmark results](performance.md) with baseline, result, delta and units. |
| Fix | Reproduction steps. Same case fails before and passes after. |
| Behavior or API | Inputs, expected and actual results, including a boundary or failure case. |
| Docs | Rendered page or walkthrough results. |
