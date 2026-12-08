import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkoutPortDefaults } from "./checkout-ports";
import { DEFAULT_PORTS } from "./env";
import { deriveWorktreePorts } from "./worktree-ports";

function checkout(gitEntry: "directory" | "file" | "none") {
  const dir = mkdtempSync(join(tmpdir(), "checkout-"));
  if (gitEntry === "directory") mkdirSync(join(dir, ".git"));
  if (gitEntry === "file")
    writeFileSync(join(dir, ".git"), "gitdir: /elsewhere/.git/worktrees/x\n");
  return dir;
}

describe("checkoutPortDefaults", () => {
  it("keeps 3000 and 3100 in the Integration checkout, where .git is a folder", () => {
    expect(checkoutPortDefaults(checkout("directory"))).toEqual(DEFAULT_PORTS);
  });

  it("derives ports from the path in a linked worktree, where .git is a file", () => {
    const dir = checkout("file");
    expect(checkoutPortDefaults(dir)).toEqual(deriveWorktreePorts(dir));
  });

  it("keeps the defaults where there is no .git, such as the container", () => {
    expect(checkoutPortDefaults(checkout("none"))).toEqual(DEFAULT_PORTS);
  });
});
