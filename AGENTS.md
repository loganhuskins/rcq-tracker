# typescript-app-template

The Template: a private starting point for self-hosted TypeScript web apps (see `GLOSSARY.md` for terms such as Template, App, Example feature, Task). One Next.js App Router app, its code in `src/`. Decisions live in `docs/adr/`.

## Stack

Node 26 and pnpm 12 (pinned by `mise.toml`, matching `engines.node` and `packageManager` in `package.json`), Next.js 16 (App Router), React 19, TypeScript 7 (strict), Tailwind 4, shadcn/ui, Zod 4, SQLite via Drizzle and better-sqlite3, Vitest, Playwright, Oxlint (type-aware), Oxfmt, Fallow, ast-grep. Every dependency is pinned to an exact version. Never add ESLint, Prettier or Biome (ADR 0002).

## Working rules

- Read existing code before adding a pattern; follow the one already there.
- Prefer the simplest working solution. No speculative abstractions.
- Verify behaviour with evidence (a test, a command's output, the running app) before claiming work is done.
- For complex tasks use separate implement, review and verify agents rather than one agent marking its own work.
- Follow `docs/development/coding-standards.md`.

## Scripts

- Setup: install [mise](https://mise.jdx.dev/getting-started.html) and run `mise install`; it is the only supported way to get Node and pnpm. `scripts/doctor` checks the machine and prints the fix for each failure. Run it first when node, pnpm, Docker or Playwright misbehaves. It is a shell script because pnpm may be the broken tool.
- `pnpm check` while working, `pnpm check:full` before opening a PR. CI runs `pnpm check:full` itself, so a step added to the script runs everywhere.
- Mutating scripts are named apart from checks: `format`, `lint:fix`, `db:*`.
- Run tools through their scripts, which carry the config paths (`config/`).
- Env is parsed only in `src/lib/env.ts`; `.env.example` lists every variable, and the scripts load an optional `.env.local`. The e2e server uses `E2E_PORT` and `data/e2e.db`, apart from `pnpm dev`.
- Run Fallow after adding, moving or deleting files or exports, and fix its findings instead of ignoring them. Use ast-grep for structural search and codebase-wide rewrites instead of regex; `pnpm lint:glossary` rejects names that use a GLOSSARY.md _Avoid_ term. See `docs/development/analysis.md`.
- Integration tests are `*.integration.test.ts`; e2e specs live in `e2e/`.
- `pnpm test:setup` (`src/setup/*.setup.test.ts`, slow, Template only, own CI job, not in `check:full`) sets up a fresh export of `HEAD` per Profile and runs that App's `check:full`; commit first, it tests `HEAD`. A new Profile adds one entry to `RUNS`.

## Code organisation

- The root holds only files a tool requires there. A new tool config goes in `config/` when its CLI accepts a path; editor-discovered configs (`.oxlintrc.json`, `.oxfmtrc.json`, `vitest.config.ts`, `playwright.config.ts`) stay at the root.
- `src/` holds the App code, `config/` holds tool config (`drizzle.config.ts`, `.fallowrc.json`, `ast-grep/`), and `deploy/` holds the image and compose files.
- `src/app/` routes and layouts (Server Components by default; Client Components only for interaction).
- `src/components/ui/` shadcn/ui components; `src/lib/` shared helpers.
- A feature lives in its own folder. A directory exists only when something lives in it.
- `src/features/tasks/` is the Example feature: `task-input.ts` (Zod schema), `task-store.ts` (the only module touching the `tasks` table), `actions.ts` (Server Actions for create, edit, status change and delete; the store returns an explicit `not-found` result for a missing Task), and its components (`task-row.tsx` is the per-Task client component; `task-feedback.tsx` is the live region that reports outcomes). Its table is in `src/lib/schema.ts`; the migrations are in `drizzle/`.

## Database and migrations

- SQLite through Drizzle on better-sqlite3 (ADR 0001); the schema is the source of truth.
- Change the schema, run `pnpm db:generate`, commit the generated migration. Apply with `pnpm db:migrate`; migrations never run implicitly.
- One module owns each table and all access to it.

## Testing

- Test behaviour through public seams: the browser (Playwright), the data module with a real temporary SQLite file (Vitest), and pure functions (Vitest unit). No mocks.
- Write the test first and watch it fail.

## DevTools MCP

- Use the `next-devtools` MCP (configured in `.mcp.json` and `.codex/config.toml`) to inspect the running dev server: runtime errors, routes, compilation issues. Call `nextjs_index` first to learn your worktree's port, then `nextjs_call`.
- Load a page in a browser before calling `get_errors` or `get_page_metadata`; they need a browser session. Setup and verification: `docs/development/devtools-mcp.md`.

## Agent skills

### Issue tracker

Issues are tracked in this repo's GitHub Issues (via `gh`). See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Worktrees

Feature work happens in a git worktree, one issue per worktree, so the Integration checkout stays on a clean `main`. This is mandatory.

- **Create**: `scripts/worktree-new <issue> <slug>` makes `.claude/worktrees/<issue>-<slug>` on branch `<issue>-<slug>` from `origin/main`, copies the gitignored files listed in `.worktreeinclude`, writes its fixed `PORT`/`E2E_PORT` to `.env.local`, installs dependencies and the Playwright browser, and runs `scripts/doctor`. The full create-to-remove workflow is in `docs/development/worktrees.md`. Worktree subagents (`isolation: "worktree"`) get a folder Claude Code picks; see `docs/agents/delegation.md`.
- **Finish**: push the branch and open a PR whose body says `Closes #<issue>`. Decide whether it is a Release and label it yourself, per `docs/development/releasing.md`.
- **Clean up** after merge: `git worktree remove .claude/worktrees/<name>`, then delete the branch.
- **Implementing** one issue with `/implement`: first run `scripts/worktree-new <issue> <slug>` and work inside that worktree, even though the skill says to commit to the current branch. Then follow the steps in `docs/agents/delegation.md` ("A single issue").
- **Orchestrating** a spec's tickets in parallel: run `/implement-spec`, with the repo specifics in `docs/agents/delegation.md`.

## Role agents

Subagents use the role agents in `.claude/agents/` (explorer, implementer, merger, reviewer), which set their models; a `PreToolUse` hook enforces this. See `docs/agents/delegation.md`.

## More detail

- `docs/development/docker.md`: the production image, `deploy/compose.yaml` (`migrate` then `app`), SQLite backup and restore, 1Password secrets, pinning a published image. Image contents: `deploy/Dockerfile` and `deploy/Dockerfile.dockerignore` (the build context is the repo root); run the e2e suite against it with `E2E_BASE_URL`.
- `docs/development/releasing.md`: `release:*` PR labels, what the `publish` job does, manual tags and image retention (`.github/workflows/release.yml`; private, `GITHUB_TOKEN` only; never name the owner or repo in workflows).
- `docs/development/coding-standards.md`: the coding standards `/code-review` checks against.
- `docs/development/devtools-mcp.md`: DevTools MCP setup and verification.
- `docs/development/optional-tooling.md`: when to adopt Serena, Effect, tRPC and fast-check (none is installed, ADR 0006), and turning off Next.js telemetry.
- `docs/adr/`: architecture decisions.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
