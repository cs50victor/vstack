{{#if inputs.reviewer == 'pr-reviewability'}}
Flag independent changes only when they materially hinder verification
or rollback. Cite the unrelated change and propose the smallest ordered
split with a check per PR. Keep dependent tests, docs, migrations and
generated files together with their source. Ignore diff size.

Flag misleading names that conceal responsibilities or side effects.
Name the hidden behavior and suggest a precise replacement.
{{/if}}
