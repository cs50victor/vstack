<h1 align="center">vstack</h1>

## How to use vstack

1. Copy [CONTRIBUTING.md](CONTRIBUTING.md) and the entire [contributing/](contributing/)
   directory into your repository root. Merge local rules into the root guide.
   GitHub prioritizes `.github/CONTRIBUTING.md`. If present, point it to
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
   in your repository. Split the copied files, dev tools, hooks and CI into
   focused PRs. Start with `<type>: setup (1/n) <summary>`, replacing `n`
   with the number of PRs this repository needs.
6. [Match the CI workflow name and event policy](REPO_ENV_SETUP.md#automatic-reviews).
7. Merge the setup PRs in order. Open a new PR without commenting.
   Check that each reviewer appears once on the latest commit. Open the
   run in **Actions → vstack** to inspect individual jobs.
8. Require the reviewer statuses in branch protection once verified.
   Use `/vstack review` for a manual rerun.

The caller tracks vstack’s `main`. Pin the reference to a reviewed commit
for controlled updates.

Any contributor can request a review. Restrict access with `jobs.review.if`. Remove
`workflow_run` for manual reviews only. Fork reviews use base repository
credentials. Keep fork code out of this privileged workflow. Review and threat
detection can send code, prompts and discussion to your gateway and incur charges.

## What gets reviewed

- [Code quality](.github/workflows/shared/code-quality.md) checks maintainability and the repository's coding standards.
- [Evidence checker](.github/workflows/shared/evidence-checker.md) checks whether tests and reported results support the PR’s claims.
- [pr scope](.github/workflows/shared/pr-scope.md) flags unrelated changes and names that obscure important behavior. There is no size cutoff.

Each reviewer posts up to five inline findings and stays silent when
there are no new findings. A new push cancels the previous automatic review.

## What fails CI

Each reviewer posts one commit status, such as `vstack / review (code quality)`.
It stays pending through publication and the final workflow result. An incomplete
review reports an error. A completed review fails if that reviewer still has
open findings. Follow the status link for the full Actions run.

[Unresolved threads](scripts/update-review-status.ts) count even on outdated
lines if `github-actions[bot]` opened them with a [vstack label](scripts/reviewers.ts).
GitHub Actions has no [trigger](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)
for resolving or reopening threads.

## Commands and replies

After resolving or reopening threads, post `/vstack refresh` once as a
top-level PR comment. It recounts open findings on the current commit and
updates only changed reviewer statuses. It skips missing, pending and
errored reviews and uses no model tokens. Use `/vstack review` to rerun
all reviewers.

Agents need a comment that triggers `issue_comment`. GitHub [suppresses
workflow events](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)
for comments posted with the workflow’s own `GITHUB_TOKEN`.

Set the optional Actions variable `VSTACK_NAME` to `atlas` to use `/atlas review`
and `/atlas refresh`. Both commands also accept `@vicatnight` as the prefix.
Set `VSTACK_MODEL` to override the default `gpt-6.3-astra`.

Reply directly to a vstack inline finding. A fresh session reads
the thread and current code, then answers there. Replies leave CI unchanged.

## Troubleshooting

If automatic reviews are missing, check that GitHub requested the named
PR workflow and [allowed the event](REPO_ENV_SETUP.md#automatic-reviews).
A merge conflict or skipped CI can prevent that request. Re-running CI does
not emit another `requested` event. Use `/vstack review` instead.

In **Actions → vstack**, check [event routing](scripts/target.ts) first.
Reruns, edited comments and closed PRs are skipped. GitHub-hosted runners must
be able to reach your gateway’s Responses API. A missing or invalid
`OPENAI_BASE_URL` stops review before inference. For missing comments, check
each reviewer's `agent`, `detection` and `safe_outputs` jobs.

The [agent](.github/workflows/review.md) can write locally with Bash but has
read-only GitHub access and no checkout. It can read everything its workflow
token can access, including untrusted PRs, comments and files at any commit.
A separate job publishes comments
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
required permissions and secrets. Explain rollback limits in the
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
