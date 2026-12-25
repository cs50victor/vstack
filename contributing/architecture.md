# Architecture

Identify callers and the behavior they depend on. Keep each rule with
the module that owns it. Hide storage, transport and retry details behind
that module's interface.

Before adding an abstraction, name the change it makes easier and the
callers it shields. Prefer an existing boundary when it already fits.

For incompatible changes, map affected callers, migration order and the
last safe rollback point. Verify compatibility during rollout.

Trace current callers and planned integrations supported by concrete
repository evidence. Check how changes propagate to users, administrators
and downstream services, including error paths.
