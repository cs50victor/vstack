#!/usr/bin/env bash
set -euo pipefail

cd "$GITHUB_WORKSPACE/source"
git add -A
git diff --cached --binary --no-ext-diff --no-textconv "$SHA" -- >"$RUNNER_TEMP/result/changes.patch"
