# vstack

Run Codex on GitHub-hosted runners to review PRs, implement issues, and propose fixes when CI fails. No Codex GitHub App required.

## Setup

1. In **Settings → Secrets and variables → Actions**, add the four settings below. Your HTTPS gateway must be reachable from GitHub.
2. Copy [examples/agent.yml](examples/agent.yml) to `.github/workflows/agent.yml` on the default branch. Replace `CI` with your workflow name or remove `workflow_run` for manual use.
3. Comment `/vic review` on your PR. Follow the run under **Actions → vstack**.

| Setting | Type | Value |
| --- | --- | --- |
| `VSTACK_RESPONSES_URL` | Variable | `https://gateway.example/v1/responses` |
| `VSTACK_TELEMETRY_URL` | Variable | `https://gateway.example/otel` |
| `PROXY_API_KEY` | Secret | Responses gateway key |
| `OTEL_CLIENT_TOKEN` | Secret | Telemetry gateway bearer token |

## Commands

Only the personal repository owner can run commands on their own issues and same-repository PRs. Start a new top-level comment with `/vic` or `@vicatnight`.

| Command | Result |
| --- | --- |
| `/vic review` | Flag problems in the PR diff |
| `/vic explain` | Summarize changes and risks |
| `/vic fix <request>` | Propose a PR patch |
| `/vic implement` | Propose a patch for an open issue |

**By default, vstack never pushes code.** It comments as `github-actions[bot]` and saves patches for one day. Eligible CI failures get one repair attempt. Public runs can expose prompts, logs, and patches.

[Enable writes, troubleshoot CI, and find traces](docs/operations.md)

## Contributing

[Contribution guide](contribution.md) · [Coding standards](CODING_STANDARDS.md) · [Matt Pocock’s skills](docs/skills.md)
