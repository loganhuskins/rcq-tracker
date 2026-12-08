import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";

// The DevTools MCP is configured twice, once per agent client. These tests keep the two
// copies pinned to the same exact version with telemetry off.
const claude = z
  .object({
    mcpServers: z.record(
      z.string(),
      z.object({
        command: z.string(),
        args: z.array(z.string()),
        env: z.record(z.string(), z.string()),
      }),
    ),
  })
  .parse(JSON.parse(readFileSync(".mcp.json", "utf8")));
const codex = readFileSync(".codex/config.toml", "utf8");

describe("next-devtools MCP config", () => {
  const server = claude.mcpServers["next-devtools"];

  it("runs a pinned next-devtools-mcp through npx for Claude Code", () => {
    expect(server?.command).toBe("npx");
    expect(server?.args.at(-1)).toMatch(/^next-devtools-mcp@\d+\.\d+\.\d+$/);
  });

  it("disables telemetry for Claude Code", () => {
    expect(server?.env["NEXT_TELEMETRY_DISABLED"]).toBe("1");
  });

  it("pins the same package version for Codex", () => {
    expect(codex).toContain("[mcp_servers.next-devtools]");
    expect(codex).toContain('command = "npx"');
    const args = (server?.args ?? []).map((arg) => JSON.stringify(arg)).join(", ");
    expect(codex).toContain(`args = [${args}]`);
  });

  it("disables telemetry for Codex", () => {
    expect(codex).toContain('env = { NEXT_TELEMETRY_DISABLED = "1" }');
  });
});
