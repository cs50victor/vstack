# Matt Pocock’s skills for vstack contributors

These links open the current upstream `SKILL.md` files in
[mattpocock/skills](https://github.com/mattpocock/skills). They are reading
material. CI does not download or execute them.

## Planning

[Grilling](https://github.com/mattpocock/skills/blob/main/skills/productivity/grilling/SKILL.md)
groups the questions you can answer now. It recommends an answer to each,
waits for your decisions, then revisits what remains. For example, decide
whether repositories can override a shared reviewer before deciding where
overrides live. [Grill me](https://github.com/mattpocock/skills/blob/main/skills/productivity/grill-me/SKILL.md)
is the short entry point to the same skill.

## Codebase organization

- [Codebase design](https://github.com/mattpocock/skills/blob/main/skills/engineering/codebase-design/SKILL.md)
  explains deep modules, which hide substantial behavior behind a small
  interface. Use it when adding a reviewer would require edits in every
  consuming repository.
- [Improve codebase architecture](https://github.com/mattpocock/skills/blob/main/skills/engineering/improve-codebase-architecture/SKILL.md)
  starts with frequently changed files, presents a visual report of possible
  refactors and walks through the design you choose using grilling.

## Pull requests

- [Code review](https://github.com/mattpocock/skills/blob/main/skills/engineering/code-review/SKILL.md)
  separates checking the intended behavior from applying written standards.
- [PR](https://github.com/mattpocock/skills/blob/main/skills/engineering/pr/SKILL.md)
  shows how to present the change, evidence and risk to a human reviewer.
- [Retro](https://github.com/mattpocock/skills/blob/main/skills/engineering/retro/SKILL.md)
  turns recurring review feedback into better checks and guidance.

In [Fixing the PR Bottleneck](https://www.youtube.com/watch?v=LlgiOCmFG_w),
Pocock covers [test design](https://www.youtube.com/watch?v=LlgiOCmFG_w&t=323s),
[separate review context](https://www.youtube.com/watch?v=LlgiOCmFG_w&t=690s)
and [merge risk](https://www.youtube.com/watch?v=LlgiOCmFG_w&t=1034s).
He recommends letting reviewers commit fixes. In vstack, reviewers report
findings and leave code changes to the author or their coding agent.
