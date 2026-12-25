<h1 align="center">vstack</h1>

## How to use vstack

1. Copy [CONTRIBUTING.md](CONTRIBUTING.md) and the entire [contributing/](contributing/)
   directory into your repository root. Merge any existing contribution rules.

   If you already have `.github/CONTRIBUTING.md`, GitHub shows it first.
   Merge its rules into the root guide and replace the old content with
   `[Contributing](../CONTRIBUTING.md)`.

2. Copy [.agents/](.agents/) into the same root. Keep existing skills.
3. In **Settings → Secrets and variables → Actions**, add these two values.
   - **Secret** `OPENAI_API_KEY` with your gateway key.
   - **Variable** `OPENAI_BASE_URL` with your gateway URL, such as
     `https://gateway.example/v1`. Leave off `/responses`.
4. Copy the GitHub templates. Preserve existing rules.

   | From vstack | To your repository |
   | --- | --- |
   | [.github/agent.yml](.github/agent.yml) | `.github/workflows/agent.yml` |
   | [.github/pull_request_template.md](.github/pull_request_template.md) | `.github/pull_request_template.md` |

5. Ask your coding agent to follow [REPO_ENV_SETUP.md](REPO_ENV_SETUP.md)
   in your repository. Include the copied files, dev tools, hooks and CI in
   the setup PR.
6. Merge the setup PR. Open another PR and verify **Actions → vstack**.
7. Finish branch protection by requiring the passing `vstack / findings`
   status. Comment `/vstack review` to rerun reviews.

The caller tracks vstack’s `main`. Pin the reference to a reviewed commit
for controlled updates.

Any contributor can request a review. Restrict access with `jobs.review.if`. Remove
`pull_request_target` for manual reviews only. Fork reviews use base repository
credentials. Keep fork code out of this privileged workflow. Review and threat
detection can send code, prompts and discussion to your gateway and incur charges.

<details>
<summary>Upgrading an existing caller</summary>

- Update `.github/pull_request_template.md`. If you copied vstack’s old
  `.agents/skills/pr/`, move any local rules into the template and remove that skill.
- Update `.agents/skills/investigation/`. If you installed vstack’s
  `handling-review` skill, migrate local edits and references to `investigation`
  before removing the old skill.
- Update `CONTRIBUTING.md` and `contributing/` together. Preserve local rules.
- Replace the old workflow with the example, including both comment triggers
  and `statuses: write`. Drop the old inputs, telemetry mapping, schedule and
  manual dispatch.
- Rename `PROXY_API_KEY` to `OPENAI_API_KEY` and `VSTACK_RESPONSES_URL` to
  `OPENAI_BASE_URL`. Strip the trailing `/responses`.
- To test before merging, replace `@main` with a reviewed PR commit SHA
  containing both [vstack.yml](.github/workflows/vstack.yml) and [review.lock.yml](.github/workflows/review.lock.yml).

</details>

## What gets reviewed

- [Bug catcher](.github/workflows/shared/bug-catcher.md) checks for incorrect results, races and missed errors.
- [Code quality](.github/workflows/shared/code-quality.md) checks maintainability and the repository's coding standards.
- [Evidence checker](.github/workflows/shared/evidence-checker.md) checks whether tests and reported results support the PR’s claims.
- [PR reviewability](.github/workflows/shared/pr-reviewability.md) flags unrelated changes and names that obscure important behavior. There is no size cutoff.

Each reviewer posts up to five inline findings and stays silent when
there are no new findings. A new push cancels the previous automatic review.

## What fails CI

Require `vstack / findings` in branch rules to block merges. The workflow
can pass while this status is red. Any reviewer can flag open findings
immediately. Only a full review with no open findings can turn the status green.

[Unresolved threads](scripts/update-review-status.ts) count even on outdated
lines if `github-actions[bot]` opened them with a [vstack label](scripts/reviewers.ts).
GitHub Actions has no [trigger](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)
for resolving or reopening threads. Push or post `/vstack review` to refresh
the status. Both rerun all four reviewers and use tokens.

## Commands and replies

Set the optional Actions variable `VSTACK_NAME` to `atlas` to use `/atlas review`.
The alias `@vicatnight review` also works. Set `VSTACK_MODEL` to override
the default `gpt-6.3-astra`.

Reply directly to a vstack inline finding. A fresh session reads
the thread and current code, then answers there. Replies leave CI unchanged.

## Troubleshooting

In **Actions → vstack**, check [event routing](scripts/target.ts) first.
Reruns, edited comments and closed PRs are skipped. GitHub-hosted runners must
be able to reach your gateway’s Responses API. A missing or invalid
`OPENAI_BASE_URL` stops review before inference. For missing comments, check
each reviewer's `agent`, `detection` and `safe_outputs` jobs.

The [agent](.github/workflows/review.md) can write locally with Bash but has
read-only GitHub access and no checkout. A separate job publishes comments
and [thread replies](scripts/verify.ts). Its rules reject approvals and change requests.
Check [job permissions](.github/workflows/review.lock.yml) before granting OIDC access.

For [gh-aw telemetry](https://github.github.com/gh-aw/reference/open-telemetry/),
set the `GH_AW_DEFAULT_OTLP_ENDPOINT` variable to the collector base URL.
For authentication, store comma-separated `key=value` headers in the
`GH_AW_DEFAULT_OTLP_HEADERS` secret using a separate collector credential.

## Contributing

Start with the [shared guide](CONTRIBUTING.md) and [vstack coding standards](CODING_STANDARDS.md).
Define the observable outcome for callers. Resolve open decisions through
[grilling](.agents/skills/grilling/SKILL.md).

For caller changes, update the [template](.github/agent.yml) and document
migration steps, permissions and secrets. Explain rollback limits in the
[PR description](.github/pull_request_template.md). Published comments survive a revert.

### Verify vstack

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
Link a run for GitHub-dependent behavior.

Compare old and new prompts on the same defect and a similar correct diff.
Report findings, false positives, misses and untested cases.
