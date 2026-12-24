<h1 align="center">vstack</h1>

Four Codex reviewers check each pull request when it opens, reopens or gets a new push.

## How to use vstack

1. Copy vstack’s [.agents/](.agents/) into your repository root. Keep any existing skills.
2. Run the commands in [REPO_ENV_SETUP.md](REPO_ENV_SETUP.md) with your `OWNER/REPO`
   to enable squash-only merges and automatic branch deletion.
3. In **Settings → Secrets and variables → Actions**, add these two values.
   - **Secret** `OPENAI_API_KEY` with your gateway key.
   - **Variable** `OPENAI_BASE_URL` with your gateway URL, such as
     `https://gateway.example/v1`. Leave off `/responses`.
4. Copy these three files from vstack into your repository.

   | From vstack | To your repository |
   | --- | --- |
   | [.github/agent.yml](.github/agent.yml) | `.github/workflows/agent.yml` |
   | [.github/contribution.md](.github/contribution.md) | `.github/CONTRIBUTING.md` |
   | [.github/pull_request_template.md](.github/pull_request_template.md) | `.github/pull_request_template.md` |

5. Add your setup and test commands to the contribution guide. Merge the files into your default branch.
6. Open a new PR and check **Actions → vstack**. Comment `/vstack review` to run it again.

The caller tracks vstack’s `main`. Pin the reference to a reviewed commit
for controlled updates.

Any contributor can request a review. Restrict access with `jobs.review.if`. Remove
`pull_request_target` for manual reviews only. Fork reviews use base repository
credentials. Keep fork code out of this privileged workflow. Review and threat
detection can send code, prompts and discussion to your gateway and incur charges.

<details>
<summary>Upgrading an existing caller</summary>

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

Each reviewer can post up to five inline findings. The reviewability agent stays
silent when it finds nothing new. The other three also post a summary. A new
push cancels the previous automatic review on that PR.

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
the thread and current code, then answers there. A top-level response to a
summary does not start a conversation. Replies leave CI unchanged.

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

[Contribution guide](CONTRIBUTING.md) · [Coding standards](CODING_STANDARDS.md)

To follow updates to the [shared guide](.github/contribution.md), link to it
from your project’s contribution guide instead of copying it.

```md
[Contribution guidelines](https://github.com/cs50victor/vstack/blob/main/.github/contribution.md)
```
