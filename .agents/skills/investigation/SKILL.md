---
name: investigation
description: Investigate every task, including small edits and human or automated PR feedback. Verify claims end to end before editing or replying.
---

1. Define the question. Separate known facts, unknowns and the decision
   the check will inform. Treat claims from people, agents, comments and
   existing patterns as hypotheses.
2. Trace each affected path from entry point to observable result, including
   callers, dependencies, configuration, errors and side effects. Cross
   repository boundaries. Before choosing a migration, search for every
   caller and verify what each uses in code, configuration or live runs.
   Distinguish deployed callers from examples and pending changes. Use
   this research to decide how to proceed. Mention callers only when
   they affect the decision, require coordination or block progress.
3. Read the implementation, run it and check relevant logs and live state.
   Record inputs, revision and observations. For bugs, reproduce the failure
   before editing.
4. Predict the result if the proposed cause or design is correct. Name a
   result that would disprove it. Run the smallest check that can produce
   that result. Revise the hypothesis when the evidence contradicts it.
5. Before adding code, check repository implementations, installed dependencies,
   the standard library and maintained packages, in that order. Verify fit.
6. After the change, repeat the original check under the same conditions.
   For fixes, show the same case failing before and passing after. Exercise
   the affected callers and a relevant failure path.

Distinguish observations from inferences. Identify the evidence behind each
conclusion. Exhaust available checks before reporting a blocker. Explain
what it prevents you from concluding.

## Review feedback

Read the full thread. Compare the original diff with the current revision.
Verify the diagnosis and proposed remedy independently.

- **Valid:** Make the smallest correct fix, retest and cite the commit and result.
- **Already fixed or incorrect:** Cite the revision or counterexample.
  Verify attribution before crediting a fix.
- **Unresolved:** Identify missing evidence or clarify intent before editing.

Reply in the original thread only when authorized.

After resolving or reopening vstack threads, post `/vstack refresh` once
as a top-level PR comment for the batch. Use the repo’s command prefix
if customized. Verify the affected checks. Use `/vstack review` only
when you need a new review.
