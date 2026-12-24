# Testing

Derive expected results from requirements. Exercise the public interface
and assert the observable outcome. Include a boundary or failure case.

Reproduce bugs before editing. If existing tests miss the failure, add a
regression test. Run the same case before and after the fix. Check that
it failed for the expected reason.

When a claim depends on an integration, exercise that integration.
Report which paths you verified and which remain untested.
