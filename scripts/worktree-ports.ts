// Prints the .env.local lines for a worktree: node scripts/worktree-ports.ts <absolute-worktree-path>
import { deriveWorktreePorts } from "../src/lib/worktree-ports.ts";

const path = process.argv[2];
if (!path) {
  console.error("usage: node scripts/worktree-ports.ts <absolute-worktree-path>");
  process.exit(1);
}
const { port, e2ePort } = deriveWorktreePorts(path);
console.log(`PORT=${port}\nE2E_PORT=${e2ePort}`);
