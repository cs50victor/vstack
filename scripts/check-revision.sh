#!/usr/bin/env bash
set -euo pipefail

[[ "$SHA" == "$ORIGINAL" && "$BRANCH" == "$ORIGINAL_BRANCH" ]] \
  || {
    echo "Target changed while Codex was running"
    exit 1
  }
