---
name: handling-review
description: Evaluate human and automated PR feedback before changing code or replying to a review thread.
---

Read the full thread, original diff and current revision. Identify the
claim, affected caller and expected behavior. Check whether later commits
already addressed it.

Trace the path and try to disprove the claim. Reproduce reported failures.
Evaluate the proposed remedy independently of the diagnosis.

- **Valid:** Make the smallest correct change. Rerun the reproduction and
  affected checks. Cite the commit and observed result.
- **Already fixed or incorrect:** Cite the relevant revision, code or
  counterexample. Attribute changes only when verified.
- **Unresolved:** State the missing evidence or behavior decision and its
  consequences. Ask a focused question before changing behavior.

Keep replies in the original thread. Only post when authorized.
