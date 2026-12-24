# Contributing to vstack

Follow the [shared guide](.github/contribution.md). Define the observable
outcome for callers. Resolve open decisions through [grilling](.agents/skills/grilling/SKILL.md).

- Automate deterministic rules. Turn recurring corrections into checks.
- For judgment calls, add a finding and counterexample to the
  [coding standards](CODING_STANDARDS.md).
- For caller changes, update the [template](.github/agent.yml) and document
  migration steps, permissions and secrets.

## Verify

Use Bun and [gh-aw](https://github.com/github/gh-aw) v1.4.8. Edit
[review.md](.github/workflows/review.md) or its [rubrics](.github/workflows/shared).
Commit the regenerated lockfile.

```sh
bun test
gh aw compile review
gh aw lint .github/workflows/review.md .github/workflows/*.yml .github/agent.yml
```

Check default and custom commands. A fork PR push selects all reviewers,
an inline reply selects its reviewer and a closed PR selects none.

Compare old and new prompts on the same defect and a similar correct diff.
Report findings, false positives, misses and untested cases.

## Pull request

Use the [title format](.github/contribution.md#open-a-pull-request) and
[PR template](.github/pull_request_template.md). Explain caller impact
and rollback limits. Published comments survive a revert.
[Match evidence to claims](.github/contribution.md#choose-evidence-for-the-change).
Link a run for GitHub-dependent behavior.
