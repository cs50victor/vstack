# Nightshift Actions

Define a Codex agent in Markdown. Choose when it runs in GitHub Actions YAML. The [example](examples/agent.yml) runs two independent reviewers on PR open, reopen, and every new push.

## Install

1. Copy [examples/agents](examples/agents) to `.github/agents/` in your repository. Put [examples/agent.yml](examples/agent.yml) in `.github/workflows/`.
2. In **Settings → Secrets and variables → Actions**, add the four settings below. GitHub-hosted runners must be able to reach your gateway.
3. Merge the files into your default branch, then open a PR from a branch in the same repository. Clean reviews pass silently. An agent that posts a comment fails its check.

| Setting | Type | Value |
| --- | --- | --- |
| `NIGHTSHIFT_RESPONSES_URL` | Variable | `https://gateway.example/v1/responses` |
| `NIGHTSHIFT_TELEMETRY_URL` | Variable | `https://gateway.example/otel` |
| `PROXY_API_KEY` | Secret | Responses gateway key |
| `OTEL_CLIENT_TOKEN` | Secret | Telemetry gateway bearer token |

## Add a reviewer

Write `.github/agents/performance.md` in plain Markdown.

> Find expensive queries inside loops. Cite a file and line and explain how the query count grows with input size.

Add the filename without its extension to the workflow matrix.

```yaml
matrix:
  agent: [bug-catcher, code-quality, performance]
```

Reviews are read-only and limited to the personal repository owner's own PRs. Prompts come from the default branch. Public runs can expose prompts, logs, and replies.

[Manual triggers, CI repair, publishing, and traces](docs/operations.md)
