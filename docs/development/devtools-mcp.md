# DevTools MCP

The Next.js DevTools MCP (`next-devtools-mcp`) lets a coding agent read the running dev server's errors, routes and compilation issues. It needs Next.js 16 or later, which exposes `/_next/mcp` on every `pnpm dev`.

## Configuration

Two committed files run the same pinned server through `npx`, with telemetry off (`NEXT_TELEMETRY_DISABLED=1`). Claude Code reads `.mcp.json`; Codex does not, so it has its own `.codex/config.toml`. Bump the version in both files in the same commit (`src/lib/mcp-config.test.ts` fails if they differ).

- `.mcp.json`: Claude Code, project scope.
- `.codex/config.toml`: Codex, project scope.

No port setting is needed. The server finds dev servers on 3000-3010 and, by process name (`next-server`), on any other port, including a worktree's derived port (ADR 0003).

## One-time setup per user

- **Claude Code:** start `claude` in the repo and approve the `next-devtools` server when asked. `claude mcp list` shows `Pending approval` until you do. `claude mcp reset-project-choices` undoes it.
- **Codex:** trust the project once; Codex reads `.codex/config.toml` only for trusted projects. `codex mcp list` should then show `next-devtools`.

Neither step writes to your global config from this repo.

## Tools

- `nextjs_index` (optional `port`): lists running dev servers and their runtime tools. Call it first; its `port` is what `nextjs_call` needs.
- `nextjs_call` (`port`, `toolName`, optional `args`): calls a runtime tool, such as `get_routes`, `get_compilation_issues`, `get_errors`, `get_logs`.
- `nextjs_docs`, `browser_eval`: point at the version-matched Next docs in `node_modules/next/dist/docs/` and at the `agent-browser` CLI.

`get_errors` and `get_page_metadata` need a browser session: open a page of the App first, or they return `No browser sessions connected`. `get_routes` and `get_compilation_issues` do not.

## Verify

Run from your worktree. The port is `PORT` in `.env.local`.

1. Start the dev server: `pnpm dev` (background). Check `curl -s -o /dev/null -w '%{http_code}\n' http://localhost:$PORT/` prints `200`.
2. From an agent session, call `nextjs_index` with no arguments. Expect `"success":true` and a server entry whose `port` is your `PORT`. Other worktrees' servers appear too; use yours.
3. Call `nextjs_call` with `{"port": <PORT>, "toolName": "get_routes"}`. Expect `appRouter` listing `/` and `/api/health`.
4. Call `nextjs_call` with `{"port": <PORT>, "toolName": "get_compilation_issues"}`. Expect `"issues":[]`.
5. Open the page in a browser, then call `get_errors`.

Without an agent session, drive the server over stdio instead: spawn `npx -y next-devtools-mcp@0.4.2` and send newline-delimited JSON-RPC `initialize`, `notifications/initialized`, `tools/list` (expect `browser_eval`, `nextjs_docs`, `nextjs_index`, `nextjs_call`), then the `tools/call` requests above.

`pnpm dev` leaves `AGENTS.md` unchanged: the Next.js-managed block (`nextjs-agent-rules`) is committed. Check with `git status` after a dev run.
