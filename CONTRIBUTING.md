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
before asking about anything that depends on them. See [Grilling](https://github.com/mattpocock/skills/blob/main/skills/productivity/grilling/SKILL.md).

## Verify the change

Keep each PR small enough to review and revert independently. For a bug,
reproduce it first, make the smallest fix, then run the relevant suite.

Use Bun and [gh-aw](https://github.com/github/gh-aw) v1.4.8. Edit the
[workflow source](.github/workflows/review.md) or its shared prompts and
commit the regenerated lock file. Test the default `/vstack review` and
a custom `VSTACK_NAME`. Check that a push to a fork PR selects every
reviewer, an inline reply selects one and a closed PR selects none.

```sh
bun test
gh aw compile review
gh aw lint .github/workflows/review.md .github/workflows/*.yml examples/agent.yml
```

For a reviewer prompt, try the same two diffs before and after the edit.
Use one real defect and a similar change that is correct. A useful prompt
catches the defect without asking the author to change the correct code.
Record any case you could not run.

## Open the PR

Use the [title format](.github/contribution.md#open-a-pull-request) and fill
in both sections of the [PR template](.github/pull_request_template.md).
Under **Why**, explain the impact on calling repositories and what a
revert can undo. Reverting a workflow leaves published comments in place.
Under **Evidence**, [match the proof to the change](.github/contribution.md#choose-evidence-for-the-change).
For a reviewer prompt, show the finding and the case that should pass.
Link a run when the behavior depends on GitHub.

If a reviewer has to make the same correction twice, turn it into a check
when possible. Otherwise add a concrete example to the standards.
