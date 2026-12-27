# Code standards

Follow the project's `CODING_STANDARDS.md` when present. Verify that
existing patterns meet the requirements before reusing them.

## Design and reuse

Trace how changes reach users, administrators and downstream services,
including error paths. Include planned callers when the repository shows
how they will use the change.

Check these sources in order before writing custom code.

1. Existing functions, queries, endpoints and components
2. Installed dependencies
3. Standard library
4. Maintained external packages

Verify behavior and maintenance costs. Extend a suitable implementation
before duplicating it. Correct faulty patterns in scope. Put broader fixes
in separate PRs.

Keep each rule in the module that owns it. Hide storage, transport and
retry details behind its interface. Before adding an abstraction, name
the change it makes easier and the callers it shields.

## Contracts and errors

Validate external input at the boundary. Handle errors where recovery is
possible. Otherwise preserve the cause and identify the failed operation.

When all callers can move together, update them directly and remove the
old path. Keep compatibility only for a verified dependency, rollout
constraint or explicit support commitment. Verify what would break
without it and when temporary support can end. Check the rollout order
and identify the last safe rollback point.

## Naming and clarity

Use the same domain terms in code, tests, docs and reviews. Name files
for their responsibility and functions for their action. Make writes
and other side effects clear at the call site.

Name variables for their values. Include units when the type leaves them
ambiguous. Read boolean names as predicates in a condition.

Explain constraints the code cannot express. Automate recurring,
deterministic checks. For judgment calls, document the failure and a
counterexample.
