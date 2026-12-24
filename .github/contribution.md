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

Use a short title such as `fix: stop retrying after the final attempt`.
Cover these points in the description.

- Explain **what changed** for users and why.
- Show **how you verified it**. Link a passing run or give reproduction
  steps. Mention anything you could not verify.
- Describe the **merge risk**. Identify who could be affected and what
  would need a separate recovery step after a revert.

Reply to review feedback in the original thread with the fix or the
evidence behind your decision.
