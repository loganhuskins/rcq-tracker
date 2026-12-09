# rcq-tracker

A Static App: a prerendered Next.js App Router site with no runtime backend (see `GLOSSARY.md` for terms such as App and Profile). One app, its code in `src/`. Decisions live in `docs/adr/`.

## Stack

Node 26 and pnpm 12 (pinned by `mise.toml`, matching `engines.node` and `packageManager` in `package.json`), Next.js 16 (App Router, `output: "export"`), React 19, TypeScript 7 (strict), Tailwind 4, shadcn/ui, Zod 4, Vitest, Playwright, Oxlint (type-aware), Oxfmt, Fallow, ast-grep. Every dependency is pinned to an exact version. Never add ESLint, Prettier or Biome (ADR 0002).

## Working rules

- Read existing code before adding a pattern; follow the one already there.
- Prefer the simplest working solution. No speculative abstractions.
- Verify behaviour with evidence (a test, a command's output, the running app) before claiming work is done.
- For complex tasks use separate implement, review and verify agents rather than one agent marking its own work.
- Follow `docs/development/coding-standards.md`.

## Scripts

- Setup: install [mise](https://mise.jdx.dev/getting-started.html) and run `mise install`; it is the only supported way to get Node and pnpm. `scripts/doctor` checks the machine and prints the fix for each failure. Run it first when node, pnpm or Playwright misbehaves. It is a shell script because pnpm may be the broken tool.
- `pnpm check` while working, `pnpm check:full` before opening a PR. CI runs `pnpm check:full` itself, so a step added to the script runs everywhere.
- `pnpm build` writes the static export to `out/`; `pnpm preview` serves it on `PORT` with the static file server, as a host would; run it after `pnpm build`. `pnpm test:e2e` builds a fresh export and runs the browser tests against it with the same server, so no Next.js server runs.
- Mutating scripts are named apart from checks: `format`, `lint:fix`.
- Run tools through their scripts, which carry the config paths (`config/`).
- Env is parsed only in `src/lib/env.ts`; `.env.example` lists every variable, and the scripts load an optional `.env.local`. The variables are `PORT` and `E2E_PORT` for local servers and `BASE_PATH`, the build-time sub-path (empty is the root; `pnpm preview` and `pnpm test:e2e` serve under it too), and `E2E_FIXTURE`, which only the e2e server sets; the export reads no environment at run time.
- `pnpm locator:check` runs the Locator check: it reads the Wizards event locator's live API, compares its Listings with the schedule and prints the findings. It is not part of `pnpm check` or `check:full`; its unit tests are. Only the weekly workflow (`.github/workflows/locator-check.yml`) passes `--report`, which opens and closes the check's GitHub issues. See `docs/development/locator-check.md`.
- Run Fallow after adding, moving or deleting files or exports, and fix its findings instead of ignoring them. Use ast-grep for structural search and codebase-wide rewrites instead of regex; `pnpm lint:glossary` rejects names that use a GLOSSARY.md _Avoid_ term. See `docs/development/analysis.md`.
- e2e specs live in `e2e/`. They set "now" with Playwright's clock. The sample RCQs are served at `/fixture/` (an empty schedule at `/fixture/empty/`, three fixed RCQs at `/fixture/snapshot/`, which most page tests read so that adding real RCQs changes no test, the snapshot plus a Time TBA and a Date not final RCQ at `/fixture/unsettled/`, and twelve RCQs, more than the list shows before Later RCQs, with an RC no Round feeds at `/fixture/long/`) only in the e2e build: a `src/app/**/page.fixture.tsx` is a route only with `E2E_FIXTURE=1` (`pageExtensions` in `next.config.ts`), and `pnpm check:export`, part of `check:full`, fails when `out/` holds the route or a sample venue, or when browser code under `out/_next/static` carries Zod. Keep the client path (`live-schedule.tsx` and what it imports) free of runtime imports of `schedule-schema.ts` and `schedule-data.ts`; the page passes the parsed schedule as a prop.

## Code organisation

- The root holds only files a tool requires there. A new tool config goes in `config/` when its CLI accepts a path; editor-discovered configs (`.oxlintrc.json`, `.oxfmtrc.json`, `vitest.config.ts`, `playwright.config.ts`) stay at the root.
- `src/` holds the App code and `config/` holds tool config (`.fallowrc.json`, `ast-grep/`).
- `src/app/` routes and layouts. Every page is prerendered at build time, so a route needs no server: no route handlers, Server Actions or dynamic rendering. Server Components by default; Client Components only for interaction.
- `src/components/ui/` shadcn/ui components; `src/lib/` shared helpers.
- A feature lives in its own folder. A directory exists only when something lives in it.
- `src/features/schedule/` is the one feature the page shows. `schedule-view.tsx` (server) is the page shell; `live-schedule.tsx` is the client root: it runs the lifecycle against the browser's clock and owns the selection (`use-selection.ts`) and the open RCQ details (`rcq-details.tsx`, a Dialog from 768px and a Drawer below). Downloads go through `calendar-download.ts`, which builds the text with `ics.ts`.

- `src/features/locator-check/` is the Locator check, which no page imports: `listings.ts` parses the locator's responses, `compare.ts` turns the schedule and the Listings into findings, and `issue.ts` renders the issue and decides which issues a run opens and closes. `scripts/locator-check.ts` fetches and calls them. Plain Node runs these, so every import in the chain, `schedule-data.ts` included, ends in `.ts`.

## Testing

- Test behaviour through public seams: the browser (Playwright, against the export) and pure functions (Vitest unit). No mocks.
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
- **Finish**: push the branch and open a PR whose body says `Closes #<issue>`.
- **Clean up** after merge: `git worktree remove .claude/worktrees/<name>`, then delete the branch.
- **Implementing** one issue with `/implement`: first run `scripts/worktree-new <issue> <slug>` and work inside that worktree, even though the skill says to commit to the current branch. Then follow the steps in `docs/agents/delegation.md` ("A single issue").
- **Orchestrating** a spec's tickets in parallel: run `/implement-spec`, with the repo specifics in `docs/agents/delegation.md`.

## Role agents

Subagents use the role agents in `.claude/agents/` (explorer, implementer, merger, reviewer), which set their models; a `PreToolUse` hook enforces this. See `docs/agents/delegation.md`.

## More detail

- `docs/development/adding-events.md`: adding RCQs, venues, Rounds and national events to `src/features/schedule/schedule-data.ts`, and what to confirm first. Follow it whenever the owner sends events.
- `docs/development/locator-check.md`: what the Locator check reports, how to run it, and the facts about the locator's API.
- `docs/development/coding-standards.md`: the coding standards `/code-review` checks against.
- `docs/development/devtools-mcp.md`: DevTools MCP setup and verification.
- `docs/development/optional-tooling.md`: when to adopt Serena, Effect, tRPC and fast-check (none is installed, ADR 0006), and turning off Next.js telemetry.
- `docs/adr/`: architecture decisions.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
