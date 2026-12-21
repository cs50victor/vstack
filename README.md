# vstack

Run Codex reviews and one automatic repair on GitHub-hosted runners with [GitHub Agentic Workflows](https://github.github.com/gh-aw/).

- **Review** runs each Markdown reviewer independently. A clean review passes silently. The GitHub App posts one comment per reviewer with findings, names the reviewer in the heading and fails its check.
- **Fix** waits for tests and all reviewers. If either fails, one fixer can push a single repair to the PR branch. The App’s push runs the checks again without triggering another fix.

## Install

1. [Configure the GitHub App, gateway and telemetry](docs/operations.md) for your personal repository.
2. Copy [examples/agents](examples/agents) to `.github/agents/` and [examples/agent.yml](examples/agent.yml) to `.github/workflows/agent.yml`. Replace `make test` with your test command.
3. Merge those files into the base branch, then open a PR from another branch in the same repository.

To add a reviewer, write plain Markdown in `.github/agents/performance.md` and add `performance` to the YAML matrix. Keep triggers in the caller workflow.

## Contributing

[Contribution guide](contribution.md) · [Coding standards](CODING_STANDARDS.md) · [Matt Pocock’s skills](docs/skills.md)
