# Code analysis: Fallow and ast-grep

Both tools are pinned devDependencies.

## Fallow

`pnpm fallow` finds unused files, exports, types and dependencies, duplicated code and overly complex functions. It exits non-zero on any error-level finding, and `pnpm check:full` and CI run it. Run it before opening a PR; fix the code rather than adding an ignore.

- Config is `config/.fallowrc.json`; `pnpm fallow` passes it with `--config`. Its `entry`, `ignorePatterns` and `ignoreExports` paths resolve from the repo root (the working directory), not from `config/`. Every setting departs from Fallow's defaults, so each is a recorded deviation with its reason. None is an ADR: each is a reversible setting, not a decision that shapes the Template.
  - `entry`: `scripts/e2e-server.ts` is started by Playwright through a command string and `scripts/worktree-ports.ts` by the `scripts/worktree-new` shell script; Fallow sees neither. Without the entries it reports both as unused files.
  - `ignorePatterns`: `.claude/**` is agent configuration (hooks, role agents), not App code, and is not part of the build. `src/setup/static/**` is the Static overlay: its files replace Template files only in a Static App, so in the Template nothing reaches its files and its imports resolve only once it is copied into a Static App. tsc and Oxlint exclude it for the same reason, and `pnpm test:setup` checks it, Fallow included, inside a set-up Static App. `src/setup/github-pages/` holds no code, so it needs no ignore.
  - `ignoreExports`: `src/components/ui/**` is shadcn/ui output; unused variants and exports are expected, and deleting them makes the next `shadcn add` noisy.
  - `ignoreDependencies`: `lucide-react` is the icon library shadcn components import when they are added; `shadcn` provides `tailwind.css`, imported from CSS, which Fallow does not follow.
  - `health.maxCrap: 0`: turns off the CRAP score. CRAP combines complexity with test coverage, and this repo produces no coverage data (no coverage provider is installed), so without coverage every function is scored as untested and the gate would fail on any non-trivial component. The cyclomatic and cognitive limits still apply. Revisit it only if you add coverage reporting.
- Next.js support depends on `next` being declared in `package.json`. Without it Fallow finds no entry points and reports every route, layout and component as unused. Route files, layouts, `loading`/`error` files, `src/app/api/health/route.ts`, `"use server"` actions and `"use client"` components need no config.
- Useful commands: `pnpm fallow dead-code --trace <file>:<export>` (who uses this?), `pnpm fallow list --entry-points`, `pnpm fallow dupes`, `pnpm fallow health`.
- The `[WARN] Failed to replace env in config` lines about `.npmrc` tokens come from the machine's npm config, not this repo.

## ast-grep

`pnpm ast-grep` runs the `ast-grep` binary (not the deprecated `sg`). Use it for structural search and codebase-wide rewrites where grep would match text instead of syntax. `pnpm check` (and so `check:full` and CI) also runs `pnpm lint:glossary` (`ast-grep scan -c config/ast-grep/sgconfig.yml`) with the one rule in `config/ast-grep/rules/`, described below.

Search, here for every `useActionState` call (use `--lang tsx` for TSX):

```sh
pnpm ast-grep run --pattern 'useActionState($$$ARGS)' --lang tsx src/features
```

Rewrite. Dry run by default, which prints a diff; add `-U` to apply it:

```sh
pnpm ast-grep run --pattern '<label $$$A>$$$K</label>' --rewrite '<Label $$$A>$$$K</Label>' --lang tsx src/features
```

`$NAME` matches one node and `$$$NAME` matches any number. Review the diff, apply with `-U`, then run `pnpm check`.

### Glossary rule

`config/ast-grep/rules/glossary-avoided-terms.yml` (loaded through `config/ast-grep/sgconfig.yml`, whose `ruleDirs` resolve from its own folder) fails `pnpm lint:glossary` on a name this repo declares that uses a term `GLOSSARY.md` lists as _Avoid_, for example `todoList` or `TaskItem` where the glossary says Task. Rename it to the glossary term.

- It checks declarations only (variables, functions, parameters, classes, types, properties, methods, object keys), so a library's own names such as `testInfo.project` pass. Silence a name you cannot change with `// ast-grep-ignore: glossary-avoided-terms` on the line above.
- It matches one word of a camelCase, snake_case or UPPER_CASE name, so `projectName` fails and `itemize` passes.
- It covers single-word terms. A multi-word avoided term (`sample app`) is not checked. `src/lib/glossary-avoided-terms.test.ts` fails when the rule's word list and the glossary's drift apart, so add a new avoided word to both.
- The rule `ignores` `src/components/ui/**`: shadcn/ui output uses the library's own names, such as `variant`, and renaming them would make the next `shadcn add` noisy, the same reason Fallow ignores its exports.
- `config/ast-grep/sgconfig.yml` parses `.ts` files with the TSX grammar so one rule covers both.
