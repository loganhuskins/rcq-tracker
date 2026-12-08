# Oxc for lint and format

Oxlint (with type-aware rules) is the only linter and Oxfmt is the only formatter; `tsc --noEmit` stays the complete type check. They are much faster than ESLint and Prettier, and Oxlint covers 77 of the 86 rules `eslint-config-next` enables, including every Next.js rule, with no serious gap. Adding ESLint, Prettier or Biome needs a demonstrated capability gap recorded in a new ADR.

## Consequences

- Oxfmt is pre-1.0, so it is pinned to an exact version: an upgrade may reformat files.
- Some rules, such as React's rules of hooks, are off by default and are enabled explicitly in `.oxlintrc.json`.
