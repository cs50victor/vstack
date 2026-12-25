---
name: pr
description: Prepare a pull request with reproducible evidence and a rendered diagram when flow, architecture or ownership changes.
---

Use the repository's PR template and contribution rules. Apply Matt Pocock's
guidance within those sections. Preserve local headings and checklist.

```sh
curl -fsSL https://raw.githubusercontent.com/mattpocock/skills/main/skills/engineering/pr/SKILL.md
```

Verify each checklist item before marking it complete. Back claims with
actual results. Explain remaining gaps.

For changes to control flow, architecture or ownership, diagram the affected
paths or responsibilities in Mermaid. Render and inspect the PNG.

```sh
mmdc -i flow.mmd -o flow.png
```

Place `![Description of the change](./flow.png)` under Evidence with
the PNG beside the body file. When authorized to publish, use
`--body-file pr.md --attach flow.png` with `gh pr create` or `gh pr edit`
if supported. Otherwise use a native upload. Verify the published image.
