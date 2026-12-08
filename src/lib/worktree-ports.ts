type WorktreePorts = { port: number; e2ePort: number };

const FIRST_PORT = 3100;
// 3100-3999 is 900 ports: the dev port takes the lower half, the e2e port the same offset in the upper half.
const HALF = 450;

/** FNV-1a, 32-bit. */
function hash(input: string): number {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(input)) {
    h ^= byte;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * A dev port and an e2e port for a worktree, fixed for its path (pass the absolute path).
 * Both fall in 3100-3999 and always differ. Two paths can still hash to the same port;
 * `scripts/worktree-new` writes the result to `.env.local`, so a clash is fixed by editing it.
 */
export function deriveWorktreePorts(worktreePath: string): WorktreePorts {
  const offset = hash(worktreePath) % HALF;
  return { port: FIRST_PORT + offset, e2ePort: FIRST_PORT + HALF + offset };
}
