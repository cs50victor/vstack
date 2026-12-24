<h1 align="center">vstack</h1>

Four Codex reviewers run in parallel when a pull request opens, reopens or
gets a new push. Each can leave up to five inline findings. The reviewability
agent stays silent when it finds nothing new. The other three also post a summary.
Reply to a finding to ask that reviewer a follow-up question.

- [Bug catcher](.github/workflows/shared/bug-catcher.md) checks for incorrect results, races and missed errors.
- [Code quality](.github/workflows/shared/code-quality.md) checks maintainability and the repository's coding standards.
- [Evidence checker](.github/workflows/shared/evidence-checker.md) checks whether tests and reported results support the PR’s claims.
- [PR reviewability](.github/workflows/shared/pr-reviewability.md) flags unrelated changes and names that obscure important behavior. There is no size cutoff.

## What fails CI

Require `vstack / findings` in branch rules to block merges. The workflow
can pass while this status is red. Any reviewer can flag open findings
immediately. Only a full review with no open findings can turn the status green.

[Unresolved threads](scripts/update-review-status.ts) count even on outdated
lines if `github-actions[bot]` opened them with a [vstack label](scripts/reviewers.ts).
GitHub Actions has no [trigger](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)
for resolving or reopening threads. Push or post `/vstack review` to refresh
the status. Both rerun all four reviewers and use tokens.

## Install in a repository

1. In **Settings → Secrets and variables → Actions**, save your gateway key as
   the **secret** `OPENAI_API_KEY`. Set the **variable** `OPENAI_BASE_URL` to
   your HTTPS base URL, such as `https://gateway.example/v1`. Omit `/responses`.
   GitHub-hosted runners must be able to reach the gateway's Responses API.
2. Copy [examples/agent.yml](examples/agent.yml) to
   `.github/workflows/agent.yml` on the default branch. The example tracks
   vstack's `main`. Pin the reference to a reviewed commit for controlled updates.
3. Open a PR or push to an open one. A newer push cancels the previous
   automatic review on that PR. Use a top-level comment such as
   `/vstack review check the retry logic` for a manual review.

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

## Commands and replies

Set the optional Actions variable `VSTACK_NAME` to `atlas` to use `/atlas review`.
The alias `@vicatnight review` also works. Set `VSTACK_MODEL` to override
the default `gpt-6.3-astra`.

Reply directly to a vstack inline finding. A fresh session reads
the thread and current code, then answers there. A top-level response to a
summary does not start a conversation. Replies leave CI unchanged.

## Troubleshooting

In **Actions → vstack**, check [event routing](scripts/target.ts) first.
Reruns, edited comments and closed PRs are skipped. A missing or invalid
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

### Reuse the contribution guide

Copy [the guide](.github/contribution.md) into a new repository as
`.github/CONTRIBUTING.md`. Add your project's setup and test commands,
then link to its coding standards and example pull requests.

To follow updates from vstack, paste this link into your guide instead.

```md
[Contribution guidelines](https://github.com/cs50victor/vstack/blob/main/.github/contribution.md)
```

Copy [the PR template](.github/pull_request_template.md) to the same path on
your default branch to prefill **Why** and **Evidence**. The
[evidence checker](.github/workflows/shared/evidence-checker.md) describes
what to look for, including UI screenshot matrices and benchmark results.
The template adds no merge requirement.
