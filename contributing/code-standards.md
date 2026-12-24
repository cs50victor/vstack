# Code standards

Follow local conventions and the project's `CODING_STANDARDS.md` when present.
Reuse existing types and utilities. Keep one source of truth for each rule.

Validate external input at the boundary. Handle errors where recovery is
possible. Otherwise preserve the cause and identify the failed operation.

Explain constraints that the code cannot express. Automate recurring,
deterministic checks. For judgment calls, document the failure and a
counterexample.
