# Optional tooling and telemetry

Serena, Effect, tRPC and fast-check are not installed (ADR 0006). The Example feature shows that plain TypeScript, Zod and Server Actions cover a typical App. Add one of these only when its trigger below is true, in its own pull request. Versions are the registry latest on 2026-11-29; re-check before adopting.

| Tool       | Adopt when                                                                                                             | Keep off when                             |
| ---------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Serena     | Agents grep for symbols and read whole files to find callers, or renames across many files keep breaking               | A small App where grep and Read are cheap |
| Effect     | Many retried, timed-out or resource-holding service calls that need typed errors and scoped cleanup                    | CRUD Apps like the Example feature        |
| tRPC       | A client other than the App's own UI (mobile, CLI, third party), or many typed procedures shared by TypeScript clients | The App's UI is the only client           |
| fast-check | Pure logic with clear invariants: parsers, serializers, reducers, state transitions, business rules                    | UI rendering, database tests, real I/O    |

## Serena

An MCP server that gives agents language-server tools: find symbol, find referencing symbols, symbol-level edits and rename. These are type-aware where grep is text-only. Source: https://github.com/oraios/serena, PyPI `serena-agent` 2.1.0.

- **Setup.** Needs `uv`, Python 3.11 or later and Node (Serena installs its own TypeScript language server). Install with `uv tool install -p 3.13 serena-agent`, then `serena init`. Install it from its README, never from an MCP or plugin marketplace. Register it per project, not user-wide: `claude mcp add serena -- serena start-mcp-server --context claude-code --project "$(pwd)"`. For Codex, `serena setup codex` writes user-level config, so each developer runs it. If startup is slow, raise `MCP_TIMEOUT`.
- **Trade-offs.** A language-server process per project and its tool schemas in every session's context (neither measured). The application is GPL-3.0-or-later: fine for private use, check before distributing an App that bundles it. Fast-moving, so pin the version. Keep it out of CI.
- **Unverified.** The `.serena` file layout, indexing time and token savings.

## Effect

A library for typed errors (`Effect<A, E, R>`), scoped resources, structured concurrency, retry schedules and dependency injection. Version 4.1.7 (`npm install effect`); v4 folds the old `http`, `rpc`, `cli` and `sql` packages into `effect/*`, and some modules are still experimental.

- **Trade-offs.** A new programming model (generators, pipes, Layers) for everyone who touches the code. Zod already covers validation, and Effect's `Schema` overlaps it, so pick one. Server Actions and Server Components run plain async functions, so run Effects at the boundary (for example with `Effect.runPromise`); this is an inference, not verified against a Next.js App.
- **Triggers.** Several external calls need retries with backoff and typed failures; background jobs must be cancelled, retried or resumed; connections or streams must close on every path; error handling spreads over many layers.

## tRPC

Typed RPC procedures shared between a router and TypeScript clients. `@trpc/server` 11.32.2; the App Router setup adds `@trpc/client`, `@trpc/tanstack-react-query` and `@tanstack/react-query` and a route handler at `src/app/api/trpc/[trpc]/route.ts` (https://trpc.io/docs/client/nextjs/app-router-setup).

- **Trade-offs.** A second data-access path beside Server Actions, plus the extra packages and hydration setup.
- **Instead.** For the App's own UI use Server Actions. For one external HTTP endpoint, a Route Handler with a Zod schema is cheaper than tRPC. Server Actions are not a stable public HTTP contract, so a client outside the App needs a Route Handler or an API layer.

## fast-check

Property-based testing: it generates many inputs and shrinks a failure to a minimal example. `fast-check` 4.11.0 and `@fast-check/vitest` 0.6.0 work with Vitest 4 on Node 26 (verified in a scratch project). Adopt per test file, with `it.prop` from `@fast-check/vitest`:

```ts
import { describe, expect } from "vitest";
import { it, fc } from "@fast-check/vitest";

describe("sort", () => {
  it.prop([fc.array(fc.integer())])("keeps length and order", (xs) => {
    const ys = [...xs].sort((a, b) => a - b);
    expect(ys).toHaveLength(xs.length);
    for (let i = 1; i < ys.length; i++) expect(ys[i - 1]).toBeLessThanOrEqual(ys[i]);
  });
});
```

The cost is that a property is harder to write than an example. Check that the peer range of `@fast-check/vitest` accepts the repo's Vitest before installing.

## Next.js telemetry

`next dev` and `next build` send anonymous usage data to Vercel by default. Turn it off per shell or CI job with `NEXT_TELEMETRY_DISABLED=1`, or once per machine with `pnpm exec next telemetry disable` (stored in your user config, not in the repo). `pnpm exec next telemetry status` shows the current state. The DevTools MCP configuration already sets the variable for its own server (`docs/development/devtools-mcp.md`).
