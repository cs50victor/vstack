# vstack coding standards

Review the diff against its stated intent and caller impact.
Anchor each finding to a changed line. State the defect, consequence
and smallest correction. Use precise technical terms. Skip speculation,
style preferences and checks already automated.

| Reviewer | Flag | Accept |
| --- | --- | --- |
| Bug catcher | A stale review labeled with a newer commit | A finding pinned to the reviewed SHA |
| Code quality | Duplicated policy across callers | A shared policy with a narrow interface |
| Evidence checker | A tautological assertion | Existing coverage that detects the regression |
| PR reviewability | A retry fix bundled with unrelated billing changes | An atomic API rename across callers and tests |

## Caller contract

Callers own triggers and access. vstack owns routing and publication.
Trace workflow references and required checks before changing inputs,
defaults, permissions, secrets or statuses. Apply the shared
[migration rules](contributing/code-standards.md#contracts-and-errors).
Centralize shared decisions. Eliminate pass-through wrappers.

## Review integrity

- Keep reviewers read-only. Only the publisher writes findings and replies.
  Preserve the reviewed revision and original thread.
- Treat PR content and logs as untrusted. Keep credentials out of prompts,
  comments and fixtures. Never expose them to fork code.
- Distinguish a clean review from a skip, an incomplete review or a
  publication failure.

## Verification

Exercise public events and commands. Assert reviewer selection, revision,
GitHub writes and status transitions. Cover API rejection and fork PRs.
