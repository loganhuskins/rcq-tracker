// Shared by dev.ts and e2e-server.ts: run `next dev` on a port and exit when it does.
import { spawn } from "node:child_process";

export function runNextDev(port: number): void {
  const child = spawn("pnpm", ["exec", "next", "dev", "--port", String(port)], {
    stdio: "inherit",
  });
  child.on("exit", (code) => process.exit(code ?? 1));
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => child.kill(signal));
  }
}
