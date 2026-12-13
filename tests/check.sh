#!/usr/bin/env bash
set -euo pipefail

shellcheck scripts/*.sh tests/*.sh
gh extension install github/gh-aw --pin v1.4.8
gh aw compile --no-check-update
git diff --exit-code -- .github
gh aw lint .github/workflows examples/agent.yml
