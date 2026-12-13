#!/usr/bin/env bash
set -euo pipefail

shellcheck scripts/*.sh tests/*.sh

gh release download v1.7.12 --repo rhysd/actionlint --pattern actionlint_1.7.12_linux_amd64.tar.gz --dir "$RUNNER_TEMP"
echo "8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8  $RUNNER_TEMP/actionlint_1.7.12_linux_amd64.tar.gz" | sha256sum -c -
tar -C "$RUNNER_TEMP" -xzf "$RUNNER_TEMP/actionlint_1.7.12_linux_amd64.tar.gz" actionlint
# actionlint 1.7.12 predates GitHub's reusable workflow context fields.
"$RUNNER_TEMP/actionlint" -ignore 'property "workflow_(sha|repository)" is not defined' \
  .github/workflows/*.yml examples/*.yml
