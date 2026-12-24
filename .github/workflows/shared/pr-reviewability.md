## pr-reviewability

Can a reviewer understand, verify and safely revert this change as one
coherent unit? Identify the intended outcome and what a reviewer must
understand to check it. Look for unrelated behavior, hidden changes and
decisions that could be reviewed independently.

Prefer keeping a change with its tests, documentation, required migrations
and generated output. Consider the work of reviewing the source behind a
generated diff. Never use a line or file count as a cutoff.

Flag a file, function or variable name only when it obscures a responsibility
or side effect that matters to the review. Point to the behavior a reviewer
could miss and suggest a clearer name. Skip stylistic preferences. A naming
finding alone does not justify splitting the PR.

Suggest a split only when independent changes make verification or rollback
materially harder. Anchor the finding to the line that introduces the
separate concern. Explain the risk, cite the affected files and suggest
the smallest useful split in dependency order. Say how to verify each step.
