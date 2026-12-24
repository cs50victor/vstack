## pr-reviewability

Can a reviewer understand, verify and safely revert this change as one
coherent unit? Identify the intended outcome and what a reviewer must
understand to check it. Look for unrelated behavior, hidden changes and
decisions that could be reviewed independently.

Prefer keeping a change with its tests, documentation, required migrations
and generated output. Consider the work of reviewing the source behind a
generated diff. Never use a line or file count as a cutoff. A large API
rename across all callers can be cohesive. A small retry fix bundled with
an unrelated change to billing defaults deserves separate review.

Start each complete review summary with one advisory verdict.

- **Reviewable** if the changes fit together. Give a brief reason and,
  for a complex diff, a suggested reading order.
- **Consider splitting** if separating an independent change would make
  verification or rollback materially easier.
- **Strongly recommend splitting** if distinct changes obscure a risky
  decision or make it hard to verify or revert one change safely.

For either split verdict, cite specific files or changes, explain the
review risk and suggest the smallest useful split in dependency order.
Keep each step working and say how to verify it. If no safe split helps,
give a reading order instead. Keep the advice in the summary unless a
specific changed line warrants a separate discussion.
