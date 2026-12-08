# rcq-tracker

A Static App: a prerendered Next.js App Router site with no runtime backend. `pnpm build` writes plain HTML, CSS and JavaScript to `out/`, and any static host can serve it. See `GLOSSARY.md` for the vocabulary and `docs/adr/` for the decisions.

## Stack

- Node 26, pnpm 12, Next.js 16 (App Router, `output: "export"`), React 19, TypeScript 7 (strict)
- Tailwind CSS 4 and shadcn/ui
- Zod 4 for validation
- Vitest and Playwright for tests
- Oxlint (type-aware) and Oxfmt for lint and format, Fallow and ast-grep for analysis

All dependencies are pinned to exact versions.

## Prerequisites

- [mise](https://mise.jdx.dev/getting-started.html), activated in your shell. It is the one supported way to get Node and pnpm: `mise.toml` pins Node 26.13.1 (the `engines.node` field in `package.json`) and pnpm 12.23.0 (the `packageManager` field), and `mise install` installs both.

`scripts/doctor` checks the machine: Node and pnpm versions, mise and the Playwright Chromium build. It prints the fix for each failed check and exits non-zero. It is a shell script, so it runs when pnpm itself is broken.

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

## Setup record

`pnpm init:project` set this App up once. It renamed the Template to this App, removed what a Static App does not need, and wrote the setup record `config/setup.json` (`{ name, profile, hosting }`). Running it again with the same choices changes nothing; it never converts an App to another Profile. CI fails while the Template's name is still present anywhere but `src/lib/init-project.ts` and `.github/workflows/ci.yml`.

## Worktree workflow

Feature work happens in one git worktree per issue, so the Integration checkout stays on a clean `main` (ADR 0003). `scripts/worktree-new <issue> <slug>` creates `.claude/worktrees/<issue>-<slug>` with its own dependencies and its own `PORT` and `E2E_PORT`, installs the Playwright browser and runs `scripts/doctor`. Push the branch and open a pull request whose body says `Closes #<issue>`. The full create-to-remove steps are in `docs/development/worktrees.md`.

## Scripts

| Script                                               | Does                                                                                     |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `pnpm dev`                                           | Run the App for development                                                              |
| `pnpm build`                                         | Prerender every page into the static export in `out/`                                    |
| `pnpm preview`                                       | Serve `out/` with a small static file server, the way a host would                       |
| `pnpm check`                                         | Format check, lint, glossary check, typecheck and unit tests, while working              |
| `pnpm check:full`                                    | `check`, then the e2e tests, the build, `check:export` and Fallow, before a pull request |
| `pnpm check:export`                                  | Fail if `out/` holds the test-only fixture route, a sample RCQ, or Zod in browser code   |
| `pnpm format`, `pnpm lint:fix`                       | Rewrite files (the checks never do)                                                      |
| `pnpm test`, `pnpm test:unit`, `pnpm test:e2e`       | Tests (see below)                                                                        |
| `pnpm fallow`, `pnpm lint:glossary`, `pnpm ast-grep` | Code analysis (`docs/development/analysis.md`)                                           |
| `pnpm init:project <name>`                           | The setup command; a repeat with the same choices changes nothing                        |

## Configuration

Environment variables are parsed once by `src/lib/env.ts` with Zod; `.env.example` documents each one. They are `PORT` and `E2E_PORT` for local servers, and `BASE_PATH` for the build (empty is the root of a domain), and `E2E_FIXTURE`, which only the e2e server sets so its build includes the test-only `/fixture/` routes. The export reads no environment at run time. Scripts load an optional `.env.local`.

## Tests

- `pnpm test:unit`: pure functions (Vitest).
- `pnpm test:e2e`: Playwright against the exported files. It builds a fresh export, serves `out/` with the same static file server as `pnpm preview` on `E2E_PORT` (default 3100), and runs at a desktop and a mobile viewport, so no Next.js server runs. A failed test keeps a trace and a screenshot in `test-results/`; open the trace with `pnpm exec playwright show-trace <path>/trace.zip`. CI uploads the traces as the `e2e-failures` artifact, even when a retry passes.
- Set `E2E_BASE_URL` to run the e2e suite against an already running copy of the site instead.
- `pnpm test` runs both.

## Export and hosting

`pnpm build` writes the whole site to `out/`: `index.html`, one `<page>/index.html` for each page, and the hashed assets under `_next/`. Nothing else is needed to serve it.

1. Build: `pnpm build`.
2. Preview: `pnpm preview` serves `out/` on `PORT` (default 3000) with the static file server; run it after `pnpm build`. Open the printed address and click through the pages.
3. Upload: copy the contents of `out/` to the root of any static host (an object-storage bucket with website hosting, a CDN, or a web server's document root). Serve `index.html` for `/`, and `<page>/index.html` for `/<page>/`.

The site is built for the root of a domain. To host it under a sub-path, set `BASE_PATH` for the build, for example `BASE_PATH=/my-app pnpm build`. Next.js inlines it into the pages and assets, so a different path needs a new build. `pnpm preview` and `pnpm test:e2e` read the same variable and serve the export under that path, so run them with the value you built with.

## CI

`.github/workflows/ci.yml` runs on pull requests and pushes to `main`: the leftover-name check, a frozen-lockfile install and the Playwright browser, then `pnpm check:full`, the same gate as local work (see `docs/development/analysis.md` for Fallow and ast-grep). On every push to `main` its `labels` job creates or resets the five triage labels, so you do not create them; see `docs/agents/triage-labels.md`.

## Agent tooling

`AGENTS.md` is the instruction file for coding agents; `CLAUDE.md` only imports it, so Claude Code and Codex read the same text. Next.js DevTools MCP (`.mcp.json`, `.codex/config.toml`) lets an agent inspect the running dev server: `docs/development/devtools-mcp.md`. Role agents and the `/implement-spec` workflow are described in `docs/agents/delegation.md`.

## Optional tooling

Serena, Effect, tRPC and fast-check are not installed (ADR 0006). When to adopt each, and how to turn off Next.js telemetry: `docs/development/optional-tooling.md`.

Agents and contributors: read `AGENTS.md`.

## GitHub Pages

Every green push to `main` deploys the export to GitHub Pages through the `deploy-pages` job in `.github/workflows/ci.yml`. Setup never publishes, pushes or changes repository settings; the one-time steps are yours, listed in `docs/development/github-pages.md`: set the Pages source to GitHub Actions and, for a custom domain, add the domain and its DNS record.
