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

Start the review summary with one verdict.

- **Reviewable** if the changes fit together. Give a brief reason and,
  for a complex diff, a suggested reading order.
- **Needs splitting** only when independent changes make verification or
  rollback materially harder. Open one finding on the changed line that
  introduces the separate concern. Cite the affected files, explain the
  risk and suggest the smallest useful split in dependency order. Keep
  each step working and say how to verify it.

If no safe split helps, give a reading order in the summary. A reading
order alone is never a finding.
