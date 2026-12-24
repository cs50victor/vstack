# Contributing

<!-- If you copy this guide, add your setup and test commands here.
     Link to any project-specific coding standards and example pull requests. -->

## Before you start

Describe the behavior you want to change and give one example of the
expected result. Check existing issues, tests and nearby code first. If a
decision is still open, explain the tradeoff and recommend an approach.

## Make and verify the change

- Keep each pull request focused on one change that can be reviewed and
  reverted on its own. Leave unrelated cleanup for a separate PR.
- For a bug, reproduce it before editing. Add a regression test when practical
  and confirm it fails before the fix and passes afterward.
- Run the relevant tests and checks. Include a failure case or boundary
  that matters to the change. For example, if you add retries, check what
  happens when the last attempt fails.
- Update examples and documentation when callers need to change anything.

## Open a pull request

Use this title format. Choose one lowercase type and start the summary
with a verb that describes the change.

```text
<feat|fix|refactor|perf|doc|docs|test|chore|build|ci|style|revert>: <summary>
```

Include both headings in every PR description, including PRs opened by CLI
or an agent.

- `## Why:` Explain the problem, who it affects and why this change helps.
  Mention any merge risk or recovery steps.
- `## Evidence:` Show how you verified each claim. Use the examples below
  that fit the change. Label anything you could not verify and explain why.

Reply to review feedback in the original thread with the fix or the
evidence behind your decision.

### Choose evidence for the change

- **Visual changes.** Include a screenshot matrix with one row per
  affected UI state and columns for **Before** and **After**. Cover every
  state the change touches, including loading, empty, populated, error,
  focus and disabled states where applicable. Show each affected viewport
  or theme. For a new screen, use only the **After** column.
- **Performance.** Report the baseline, new value and difference with
  units for each claimed improvement. Give the benchmark command, workload,
  environment and run count. Compare the same metric under the same conditions.
- **Bug fixes.** Give the reproduction steps and show the same case
  failing before the fix and passing afterward.
- **Behavior or API changes.** Show a representative input and expected
  and actual results. Include a relevant boundary or failure case.
- **Documentation.** Link the rendered page or show the result of trying
  the changed instructions.
