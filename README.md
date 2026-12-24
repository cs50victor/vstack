# vstack

vstack reviews pull requests with Codex on GitHub-hosted runners using your own Responses endpoint. It posts a review comment and cannot change code.

## Setup

1. In **Settings → Secrets and variables → Actions**, add the four settings below. Your HTTPS gateway must be reachable from GitHub.
2. Copy [examples/agent.yml](examples/agent.yml) to `.github/workflows/agent.yml` on the default branch.
3. Comment `/vstack review` on your PR. Follow the run under **Actions → vstack**.

| Setting | Type | Value |
| --- | --- | --- |
| `VSTACK_RESPONSES_URL` | Variable | `https://gateway.example/v1/responses` |
| `VSTACK_TELEMETRY_URL` | Variable | `https://gateway.example/otel` |
| `PROXY_API_KEY` | Secret | Responses gateway key |
| `OTEL_CLIENT_TOKEN` | Secret | Telemetry gateway bearer token |

## Request a review

As the owner of a personal repository, leave a top-level comment on your own open PR from a branch in that repository.

The default command is `/vstack review`. Add a focus if needed, such as `/vstack review check the retry logic`.

To customize the command, open **Settings → Secrets and variables → Actions → Variables** in the calling repository. Set `VSTACK_NAME` to the name without the slash. For example, `atlas` changes the command to `/atlas review`. The alias `@vicatnight review` works with any name.

The review runs read-only. A separate job posts the findings as `github-actions[bot]` after checking the PR revision. Issues and failed CI runs do not trigger the agent.

[Upgrade the caller, troubleshoot reviews and find traces](docs/operations.md)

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
