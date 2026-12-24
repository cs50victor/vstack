# Set up GitHub pull requests

Use the repository the user named, or the current checkout if unambiguous.
Replace `OWNER/REPO` in both commands with its full GitHub name.

Allow squash merges only, use GitHub’s default squash message and
automatically delete head branches after merge. Leave other settings unchanged.

```sh
gh api --method PATCH repos/OWNER/REPO --silent \
  -F allow_squash_merge=true -F allow_merge_commit=false -F allow_rebase_merge=false \
  -f squash_merge_commit_title=COMMIT_OR_PR_TITLE -f squash_merge_commit_message=COMMIT_MESSAGES \
  -F delete_branch_on_merge=true
```

Verify the saved settings and report any mismatch.

```sh
gh api repos/OWNER/REPO --jq '{
  allow_squash_merge, allow_merge_commit, allow_rebase_merge,
  squash_merge_commit_title, squash_merge_commit_message, delete_branch_on_merge
}'
```
