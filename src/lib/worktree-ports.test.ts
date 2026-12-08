import { describe, expect, it } from "vitest";
import { deriveWorktreePorts } from "./worktree-ports";

const paths = Array.from(
  { length: 500 },
  (_, i) => `/work/app/.claude/worktrees/${i}-slug-${i * 7}`,
);

describe("deriveWorktreePorts", () => {
  it("returns the same ports every time for the same path", () => {
    const path = "/work/app/.claude/worktrees/5-isolated-worktrees";
    expect(deriveWorktreePorts(path)).toEqual(deriveWorktreePorts(path));
  });

  it("keeps both ports inside 3100-3999", () => {
    for (const path of paths) {
      const { port, e2ePort } = deriveWorktreePorts(path);
      for (const p of [port, e2ePort]) {
        expect(Number.isInteger(p)).toBe(true);
        expect(p).toBeGreaterThanOrEqual(3100);
        expect(p).toBeLessThanOrEqual(3999);
      }
    }
  });

  it("gives the dev and e2e ports different values", () => {
    for (const path of paths) {
      const { port, e2ePort } = deriveWorktreePorts(path);
      expect(port).not.toBe(e2ePort);
    }
  });

  it("spreads different paths across different ports", () => {
    const devPorts = new Set(paths.map((p) => deriveWorktreePorts(p).port));
    expect(devPorts.size).toBeGreaterThan(200);
  });

  it("pins a known path to known ports (FNV-1a 32-bit, computed independently)", () => {
    expect(deriveWorktreePorts("/a")).toEqual({ port: 3491, e2ePort: 3941 });
  });
});
