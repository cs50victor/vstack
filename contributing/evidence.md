# Required evidence

Every PR needs reproducible steps and observed results for each claim,
even when no row below applies. Separate observations from inferences.
For any unverified claim, name the blocker and what remains unknown.

| Change | What to show |
| --- | --- |
| Control flow, architecture or ownership | Rendered Mermaid diagram of the changed paths or responsibilities. |
| UI | Before/after screenshot matrix for each affected state, viewport and theme. After only for new screens. |
| Performance | Baseline, result and delta with units under identical conditions. |
| Fix | Same reproduction fails before and passes after. |
| Behavior or API | Inputs, expected and actual results, including a boundary or failure case. |
| Contract change | Where you searched, which callers rely on the old behavior, and how each migrates. Justify any compatibility path with a concrete constraint. |
| Docs | Rendered page or walkthrough results. |

## Tests

Derive expected results from requirements. Exercise the public interface
and assert the observable outcome. When a claim depends on an integration,
exercise that integration. Include a boundary or failure case.

Reproduce bugs before editing. Confirm the failure has the expected cause.
Add a regression test if coverage is missing. Rerun the same case after the fix.

## Benchmarks

Choose a metric and representative workload. Measure the baseline before
optimizing. Identify the bottleneck and change one factor at a time.

Run the same command on both revisions with identical inputs, environment
and warmup. Verify that outputs agree. Repeat runs to estimate variance.
Report the command, workload, environment and run count. If the difference
falls within run-to-run variation, report it as inconclusive.
