#!/usr/bin/env bash
set -euo pipefail

[[ "$AGENT" =~ ^[a-z0-9][a-z0-9_-]{0,62}$ ]] || {
  echo "Invalid agent name"
  exit 1
}
event="$GITHUB_EVENT_PATH"
repo="repos/$GITHUB_REPOSITORY"
owner=$(jq -r '.repository.owner.id' "$event")
jq -e '.repository.owner.type == "User" and .sender.id == .repository.owner.id' "$event" >/dev/null || exit 0
default=$(gh api "$repo" --jq .default_branch)
kind="pr"
case "$GITHUB_EVENT_NAME" in
  pull_request)
    number=$(jq -r .number "$event")
    expected=$(jq -r .pull_request.head.sha "$event")
    ;;
  workflow_run)
    jq -e '.action == "completed" and (.repository as $repo | .workflow_run |
      .event == "pull_request" and .conclusion == "failure" and .run_attempt == 1 and
      .actor.id == $repo.owner.id and .head_repository.id == $repo.id and
      (.pull_requests | length) == 1)' "$event" >/dev/null || exit 0
    number=$(jq -r .workflow_run.pull_requests[0].number "$event")
    expected=$(jq -r .workflow_run.head_sha "$event")
    ;;
  issue_comment)
    jq -e '.action == "created" and .comment.user.id == .repository.owner.id' "$event" >/dev/null || exit 0
    number=$(jq -r .issue.number "$event")
    expected=""
    if ! jq -e '.issue.pull_request' "$event" >/dev/null; then kind=issue; fi
    ;;
  *) exit 0 ;;
esac
[[ "$number" =~ ^[0-9]+$ ]]
if [[ "$kind" == pr ]]; then
  pr=$(gh api "$repo/pulls/$number")
  jq -e --argjson owner "$owner" --arg repo "$GITHUB_REPOSITORY" --arg default "$default" '
    .state == "open" and .user.id == $owner and .head.repo.full_name == $repo and
    .head.ref != $default and .head.ref != .base.ref' <<<"$pr" >/dev/null || exit 0
  sha=$(jq -r .head.sha <<<"$pr")
  branch=$(jq -r .head.ref <<<"$pr")
  [[ -z "$expected" || "$expected" == "$sha" ]] || exit 0
  if [[ "$GITHUB_EVENT_NAME" == workflow_run || "$WRITE" == true ]]; then
    commit=$(gh api "$repo/commits/$sha")
    jq -e --argjson owner "$owner" '
      .author.id == $owner and (.commit.message | contains("Nightshift-Run:") | not)
    ' <<<"$commit" >/dev/null || exit 0
  fi
else
  gh api "$repo/issues/$number" >"$RUNNER_TEMP/issue.json"
  jq -e --argjson owner "$owner" '.user.id == $owner and .state == "open" and
    (has("pull_request") | not)' "$RUNNER_TEMP/issue.json" >/dev/null || exit 0
  branch=$default
  sha=$(gh api "$repo/commits/$(jq -rn --arg b "$default" '$b|@uri')" --jq .sha)
fi
[[ "$sha" =~ ^[0-9a-f]{40}$ ]]
printf 'number=%s\nkind=%s\nbranch=%s\nsha=%s\n' "$number" "$kind" "$branch" "$sha" >>"$GITHUB_OUTPUT"
