# Code standards

Check the project's `CODING_STANDARDS.md` and local conventions.
Search in order before writing new code.

1. Existing functions, queries, endpoints and components
2. Installed dependencies
3. Standard library
4. Maintained external packages
5. Custom implementation

Verify behavior and weigh maintenance costs. Extend a suitable implementation
before duplicating it. Correct faulty patterns in scope. Put broader fixes
in separate PRs.

Validate external input at the boundary. Handle errors where recovery is
possible. Otherwise preserve the cause and identify the failed operation.

Explain constraints that the code cannot express. Automate recurring,
deterministic checks. For judgment calls, document the failure and a
counterexample.
