# vstack

Four Codex reviewers run in parallel when a pull request opens, reopens or
gets a new push. Each can leave up to five inline findings. The reviewability
agent stays silent when it finds nothing new. The other three also post a summary.
Reply to a finding to ask that reviewer a follow-up question.

- [Bug catcher](.github/workflows/shared/bug-catcher.md) checks for incorrect results, races and missed errors.
- [Code quality](.github/workflows/shared/code-quality.md) checks maintainability and the repository's coding standards.
- [Evidence checker](.github/workflows/shared/evidence-checker.md) checks whether tests and reported results support the PR’s claims.
- [PR reviewability](.github/workflows/shared/pr-reviewability.md) flags unrelated changes and names that obscure important behavior. There is no size cutoff.

## What fails CI

After each reviewer publishes, vstack checks for unresolved inline findings
and can turn `vstack / findings` red without waiting for the other reviewers.
Only a completed review with no open vstack threads can turn it green.
Outdated threads still count. Summaries, replies and other reviewers'
comments don't.

Resolving or reopening a thread alone leaves the status unchanged. Push a
commit or post `/vstack review` as a top-level PR comment to run all four
reviewers again.

## Install in a repository

1. In **Settings → Secrets and variables → Actions**, save your gateway key as
   the **secret** `OPENAI_API_KEY`. Set the **variable** `OPENAI_BASE_URL` to
   your HTTPS base URL, such as `https://gateway.example/v1`. Omit `/responses`.
2. Copy [examples/agent.yml](examples/agent.yml) to
   `.github/workflows/agent.yml` on the default branch. The example tracks
   vstack's `main`. Pin the reference to a reviewed commit for controlled updates.
3. Open a PR or push to an open one. A newer push cancels the previous
   automatic review on that PR. Use a top-level comment such as
   `/vstack review check the retry logic` for a manual review.

The example accepts fork PRs and requests from any contributor. Each review
uses the calling repository's gateway credentials and can incur charges.
For manual reviews only, remove the `pull_request_target` trigger.
Keep any access restrictions in your caller.

## Commands and replies

Set the optional variable `VSTACK_NAME` to `atlas` to use `/atlas review`.
The alias `@vicatnight review` also works. Set `VSTACK_MODEL` to override
the default `gpt-6.3-astra`.

Reply directly to a vstack inline finding. A fresh session reads
the thread and current code, then answers there. A top-level response to a
summary does not start a conversation. The agents have
read access and cannot change code, approve or merge.

[Upgrading, permissions, optional telemetry and troubleshooting](docs/operations.md)

## Contributing

[Contribution guide](CONTRIBUTING.md) · [Coding standards](CODING_STANDARDS.md) · [Matt Pocock’s skills](docs/skills.md)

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
