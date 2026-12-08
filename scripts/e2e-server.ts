// Builds a fresh export and serves it on this checkout's E2E_PORT, under `BASE_PATH` when set. Playwright's `webServer` runs this.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { loadConfigOrExit } from "./load-config.ts";
import { createStaticServer } from "./static-server.ts";

const { e2ePort, basePath } = loadConfigOrExit();
// The e2e build alone includes the fixture routes (see `pageExtensions` in next.config.ts).
const build = spawnSync("pnpm", ["build"], {
  stdio: "inherit",
  env: { ...process.env, E2E_FIXTURE: "1" },
});
if (build.status !== 0) process.exit(build.status ?? 1);
createStaticServer(resolve("out"), basePath).listen(e2ePort);
