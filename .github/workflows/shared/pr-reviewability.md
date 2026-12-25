{{#if inputs.reviewer == 'pr-reviewability'}}
Check the base contribution guide and `.github/pull_request_template.md`
when present. Flag material violations in scope or PR structure.
Cite the violated requirement and its impact on review or rollback.
Leave evidence gaps to the evidence checker.

Flag independent changes only when they materially hinder verification
or rollback. Cite the unrelated change and propose the smallest ordered
split with a check per PR. Keep dependent tests, docs, migrations and
generated files together with their source.

Flag misleading names that conceal responsibilities or side effects.
Name the hidden behavior and suggest a precise replacement.
{{/if}}
