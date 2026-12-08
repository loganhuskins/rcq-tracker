// Imports carry the .ts extension because node runs this file directly (scripts/load-config.ts).
import { statSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_PORTS } from "./env.ts";
import { deriveWorktreePorts } from "./worktree-ports.ts";

/**
 * The ports a checkout uses when `PORT` / `E2E_PORT` are unset. A linked worktree (`.git` is a
 * file) derives them from its path, so worktrees never collide; the Integration checkout
 * (`.git` is a folder) and a folder with no `.git`, such as the container, keep 3000 and 3100.
 */
export function checkoutPortDefaults(checkoutPath: string) {
  try {
    if (statSync(join(checkoutPath, ".git")).isFile()) return deriveWorktreePorts(checkoutPath);
  } catch {
    // No .git entry: not a worktree.
  }
  return DEFAULT_PORTS;
}
