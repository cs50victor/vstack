# Contributing to vstack

Start with what someone reviewing a pull request should see. For example, if the
author pushes a new commit while a review is running, which revision should the
finding describe? Write down the expected result before changing the workflow.

## Choose the right change

- **A rule a tool can decide** belongs in a test, linter or workflow check.
- **A judgment call** belongs in the [coding standards](CODING_STANDARDS.md).
  Give one example that deserves a finding and one that should pass.
- **A change to the caller** needs an updated [example](examples/agent.yml).
  Explain what an existing repository must change, especially new permissions
  or secrets.

For an open design question, check the code and recent PRs first. Ask about
the choices that remain, give a recommendation for each, and settle those
before asking about anything that depends on them. See [Grilling](docs/skills.md#planning).

## Verify the change

Keep each PR small enough to review and revert independently. For a bug,
reproduce it first, make the smallest fix, then run the relevant suite.

On `main`, use Python 3.11 or newer and Git. For command changes, test the
default `/vstack review` and a custom `VSTACK_NAME`. Exercise both an eligible
PR and a request that should be skipped, such as a fork.

```sh
python3 -m unittest discover -s tests -v
```

For a reviewer prompt, try the same two diffs before and after the edit.
Use one real defect and a similar change that is correct. A useful prompt
catches the defect without asking the author to change the correct code.
Record any case you could not run.

## Open the PR

Start a branch from `main` and open a draft PR while the change is in progress.
Push follow-up commits to the same branch so reviewers can track the discussion
and checks in one place. Mark the PR ready when the change is complete.

Use a `type: summary` title. Keep the body brief.

- Describe the **change** from the caller’s point of view.
- Show **evidence** with a failing example and the passing result. Link a
  run when the behavior depends on GitHub.
- Explain **merge risk**. Name the repositories affected and what a revert
  can undo. Reverting a workflow leaves published comments in place.

If a reviewer has to make the same correction twice, turn it into a check
when possible. Otherwise add a concrete example to the standards.
