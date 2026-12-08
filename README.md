# typescript-app-template

A private GitHub template repository for self-hosted TypeScript web apps. It holds one Next.js App Router application at the root, wired end to end with a database, lint, format, tests and agent instructions, so every App starts from the same verified foundation. See `GLOSSARY.md` for the vocabulary and `docs/adr/` for the decisions.

## Stack

- Node 26, pnpm 12, Next.js 16 (App Router), React 19, TypeScript 7 (strict)
- Tailwind CSS 4 and shadcn/ui
- SQLite through Drizzle ORM and better-sqlite3, Zod 4 for validation
- Vitest and Playwright for tests
- Oxlint (type-aware) and Oxfmt for lint and format, Fallow and ast-grep for analysis

All dependencies are pinned to exact versions.

## Prerequisites

- [mise](https://mise.jdx.dev/getting-started.html), activated in your shell. It is the one supported way to get Node and pnpm: `mise.toml` pins Node 26.13.1 (the `engines.node` field in `package.json`) and pnpm 12.23.0 (the `packageManager` field), and `mise install` installs both.
- Docker with Compose, for `pnpm check:container` and the Docker section

`scripts/doctor` checks the machine: Node and pnpm versions, mise, Docker and the Playwright Chromium build. It prints the fix for each failed check and exits non-zero. It is a shell script, so it runs when pnpm itself is broken.

## Quick start

```sh
mise install
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
scripts/doctor
pnpm dev        # http://localhost:3000, needs no .env file
pnpm check      # format check, lint, glossary check, typecheck, unit tests
```

Run `pnpm check:full` before opening a pull request.

## Creating an App

1. On GitHub, choose "Use this template" and create a private repository named after your App (lowercase letters, digits and single hyphens, for example `my-app`). Clone it.
2. Run `pnpm install --frozen-lockfile`, then set the App up with `pnpm init:project`. Setup chooses the App's Profile (Static or Server, once; see ADR 0007), replaces the Template's name in the package name (`package.json`), this README's title, the `AGENTS.md` title, the compose image names, the `op://` references in `deploy/secrets.op.env` and the page title (`src/app/layout.tsx`), deletes the Template-only setup machinery (`src/setup/` and the `test:setup` script), and prints the Profile and each changed line. It then writes the setup record `config/setup.json` (`{ name, profile, hosting }`); commit it. Review the output with `git diff`, then commit.
   - Interactive: `pnpm init:project` in a terminal asks for the name, the Profile and, for Static, the hosting. It asks only for what you did not pass as a flag. `--interactive` forces the questions where no terminal is detected, so piped answers work.
   - Unattended: pass every choice as a flag, for example `pnpm init:project my-app --profile server`. The flags are the positional name, `--profile static|server` and `--hosting github-pages|static` (Static only). With no terminal, `pnpm init:project my-app` stays a Server setup. Any other missing choice is an error that names the flag and shows an example command.
   - Every input is checked before any file changes: an invalid name, Profile or hosting, or `--hosting` with `--profile server`, fails and changes nothing. A bad `package.json` fails the same way.
   - Repeating setup with the same choices exits 0 and changes nothing. Repeating it with a different name, Profile or hosting fails, names the current choices and changes nothing: setup never converts an established App.
   - A Static setup deletes the Server-only files and the Static overlay's own folder, copies the overlay in (`src/setup/static/`: CI workflow, README, AGENTS.md, development docs, `.gitignore` and the Static code), installs and runs `pnpm check`. `--hosting github-pages` then adds `src/setup/github-pages/` on top: a `deploy-pages` CI job, `docs/development/github-pages.md` with the owner's manual steps, and a README section. Setup never publishes, pushes or changes repository settings.
   - If the install or `pnpm check` fails after a Static setup has written its files, setup says so and prints how to restore the tree (`git checkout -- . && git clean -fd`) before you run it again.
3. CI checks that you did. In any repository whose name is not the Template's, the first CI step runs `git grep` for the Template's name and fails on any match. The exceptions: `src/lib/init-project.ts` (the constant the script replaces) and `.github/workflows/ci.yml` (the check itself). Every setup deletes `src/setup/`, whose overlay files carry the name. The lockfile and docs never contain the name. The step is skipped in the Template.
4. Remove the Example feature: follow `docs/development/removing-the-example-feature.md`.

You do not create labels. CI's `labels` job creates the triage and `release:*` labels on every push to `main`, so they exist at the latest after your first push to `main`, and usually already after the commit GitHub makes when generating the repository. See "Labels" in `docs/development/releasing.md`.

## Worktree workflow

Feature work happens in one git worktree per issue, so the Integration checkout stays on a clean `main` (ADR 0003). `scripts/worktree-new <issue> <slug>` creates `.claude/worktrees/<issue>-<slug>` with its own dependencies and its own `PORT` and `E2E_PORT`, installs the Playwright browser and runs `scripts/doctor`. Push the branch and open a pull request whose body says `Closes #<issue>`. The full create-to-remove steps are in `docs/development/worktrees.md`.

## Scripts

| Script                                                                  | Does                                                                                                                       |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`, `pnpm build`, `pnpm start`                                  | Run, build and serve the App                                                                                               |
| `pnpm check`                                                            | Format check, lint, glossary check, typecheck and unit tests, while working                                                |
| `pnpm check:full`                                                       | `check`, then integration and e2e tests, the build and Fallow, before a pull request                                       |
| `pnpm format`, `pnpm lint:fix`                                          | Rewrite files (the checks never do)                                                                                        |
| `pnpm test`, `pnpm test:unit`, `pnpm test:integration`, `pnpm test:e2e` | Tests (see below)                                                                                                          |
| `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:studio`                 | Database (see below)                                                                                                       |
| `pnpm health`                                                           | Call `/api/health` on the running App                                                                                      |
| `pnpm fallow`, `pnpm lint:glossary`, `pnpm ast-grep`                    | Code analysis (`docs/development/analysis.md`)                                                                             |
| `pnpm check:container`                                                  | Build and start the compose stack, run e2e against it, recreate it, check the data survived (`docs/development/docker.md`) |
| `pnpm init:project <name>`                                              | Rename a new App (see "Creating an App")                                                                                   |

## Example feature

The Example feature is a to-do list of Tasks (`src/features/tasks/`, page at `/`). You can add a Task (title required, up to 120 characters; optional notes), edit it, mark it done or open again, and delete it; the list survives reloads. Apply the schema first with `pnpm db:migrate`. The Task table is in `src/lib/schema.ts`; its migration is in `drizzle/`.

Every App removes the Example feature before building its own: follow `docs/development/removing-the-example-feature.md`.

## Configuration

Environment variables are parsed once by `src/lib/env.ts` with Zod; `.env.example` documents each one. `pnpm dev` needs none. Scripts load an optional `.env.local`. In production (`NODE_ENV=production`) `DATABASE_PATH` is required, and the App refuses to start with a message naming any missing or invalid variable.

## Tests and health

- `pnpm test:unit`: pure functions (Vitest). `pnpm test:integration`: real temporary SQLite files (Vitest, `*.integration.test.ts`). `pnpm test:e2e`: Playwright against its own server on `E2E_PORT` (default 3100), its own database (`data/e2e.db`) and build folder (`.next-e2e`), so it runs beside `pnpm dev`. The e2e server resets and migrates `data/e2e.db` at the start of every run. The suite runs at a desktop and a mobile viewport, and the empty-state check runs at both. A failed e2e test keeps a trace and a screenshot in `test-results/`; open the trace with `pnpm exec playwright show-trace <path>/trace.zip`. The next e2e run clears `test-results/`, so read or copy the trace before rerunning. CI uploads the traces as the `e2e-failures` artifact, even when a retry passes. `pnpm test` runs all three.
- Set `E2E_BASE_URL` to run the e2e suite against an already running App instead (`pnpm check:container` does this against the Docker image). The empty-state check deletes Tasks only when `E2E_RESET_DATA=1`; see `docs/development/docker.md`.
- `GET /api/health` runs `SELECT 1` and returns `200 {"status":"ok"}`, or `503` with the error. `pnpm health` calls it on the configured `PORT` and exits non-zero when unhealthy.

## Database

`pnpm db:generate` writes migrations from `src/lib/schema.ts` into `drizzle/`, `pnpm db:migrate` applies them, `pnpm db:studio` opens Drizzle Studio on `DATABASE_PATH`. The connection (`src/lib/db.ts`) sets WAL, `foreign_keys = ON` and a 5 second `busy_timeout`.

## Docker

`docker compose -f deploy/compose.yaml up --build` builds the production image (`deploy/Dockerfile`: `node:26-slim`, standalone output, non-root, `HEALTHCHECK` on `/api/health`), runs the one-off `migrate` service, then starts the App on http://localhost:3000 with data on the named volume `data`. Compose, backup and restore, pinning an image, and 1Password secrets (`deploy/secrets.op.env`) are in `docs/development/docker.md`.

## CI

`.github/workflows/ci.yml` runs on pull requests and pushes to `main`: a frozen-lockfile install and the Playwright browser, then `pnpm check:full`, the same gate as local work (see `docs/development/analysis.md` for Fallow and ast-grep), plus a separate job that builds the Docker image.

## Release

Every green push to `main` publishes a private image to `ghcr.io/<owner>/<repo>` (lowercased from `github.repository`) tagged `sha-<short>`. A merged PR labelled `release:patch`, `release:minor` or `release:major` also makes a Release: a `v1.2.3` tag, a GitHub Release and the image tags `1.2.3`, `1.2` and `1`, never `latest`. Agents pick the label; see `docs/development/releasing.md`, and `docs/development/docker.md` to pin a Release.

## Agent tooling

`AGENTS.md` is the instruction file for coding agents; `CLAUDE.md` only imports it, so Claude Code and Codex read the same text. Next.js DevTools MCP (`.mcp.json`, `.codex/config.toml`) lets an agent inspect the running dev server: `docs/development/devtools-mcp.md`. Role agents and the `/implement-spec` workflow are described in `docs/agents/delegation.md`.

## Optional tooling

Serena, Effect, tRPC and fast-check are not installed (ADR 0006). When to adopt each, and how to turn off Next.js telemetry: `docs/development/optional-tooling.md`.

Agents and contributors: read `AGENTS.md`.
