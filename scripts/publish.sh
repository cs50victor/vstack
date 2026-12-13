#!/usr/bin/env bash
set -euo pipefail

repo="repos/$GITHUB_REPOSITORY"
reply="$RUNNER_TEMP/result/reply.md"
grep -q '[^[:space:]]' "$reply"
if [[ "$WRITE" == false && "$(<"$reply")" == NO_FINDINGS ]]; then
  exit 0
fi
comment="$RUNNER_TEMP/comment.md"
printf '### %s · %.12s\n\n' "$AGENT" "$SHA" >"$comment"
jq -Rrs '.[0:12000] | gsub("@"; "@\u200b")' "$reply" >>"$comment"
printf '\n[Run](https://github.com/%s/actions/runs/%s)\n' "$GITHUB_REPOSITORY" "$GITHUB_RUN_ID" >>"$comment"

if [[ "$CHANGED" == true ]]; then
  [[ "$HAS_WRITER" == true ]] || {
    echo "Missing NIGHTSHIFT_TOKEN"
    exit 1
  }
  base=$BRANCH
  if [[ "$KIND" == issue ]]; then
    BRANCH="nightshift/$AGENT-$NUMBER-$GITHUB_RUN_ID"
    gh api "$repo/git/refs" -f ref="refs/heads/$BRANCH" -f sha="$SHA" --silent
  fi
  jq -s --arg repo "$GITHUB_REPOSITORY" --arg branch "$BRANCH" --arg sha "$SHA" \
    --arg title "fix: address #$NUMBER with $AGENT" --arg run "$GITHUB_RUN_ID" '{
      query: "mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { url } } }",
      variables: {input: {
        branch: {repositoryNameWithOwner: $repo, branchName: $branch},
        expectedHeadOid: $sha,
        message: {headline: $title, body: ("Nightshift-Run: " + $run)},
        fileChanges: {additions: map(.add // empty), deletions: map(.delete // empty)}
      }}
    }' "$RUNNER_TEMP/edits" \
    | gh api graphql --input - --jq .data.createCommitOnBranch.commit.url >>"$comment"
  if [[ "$KIND" == issue ]]; then
    gh api "$repo/pulls" -f head="$BRANCH" -f base="$base" -F draft=true \
      -f title="fix: address #$NUMBER with $AGENT" -f body="Closes #$NUMBER" --jq .html_url >>"$comment"
  fi
elif [[ "$WRITE" == true ]]; then
  echo "No changes to publish." >>"$comment"
fi
gh api "$repo/issues/$NUMBER/comments" -F body="@$comment" --silent
echo "::error::$AGENT posted a response on #$NUMBER. See the comment for details."
exit 1
