import { defineConfig, devices } from "@playwright/test";
import { checkoutPortDefaults } from "./src/lib/checkout-ports";
import { loadConfig } from "./src/lib/env";

const loaded = loadConfig(process.env, checkoutPortDefaults(process.cwd()));
if (!loaded.ok) throw new Error(loaded.error);
const { e2ePort, basePath } = loaded.config;

// The e2e server builds the export and serves it from its own port, so it can run beside
// `pnpm dev`. Set E2E_BASE_URL to run the same suite against an already served copy of the App.
const externalBaseUrl = process.env["E2E_BASE_URL"];
// The base URL ends in a slash so the specs can open pages with `./` and `about/`, which stay
// under `BASE_PATH`; a path starting with `/` would leave it.
const served = externalBaseUrl ?? `http://localhost:${e2ePort}${basePath}`;
const baseURL = served.endsWith("/") ? served : `${served}/`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env["CI"]),
  retries: process.env["CI"] ? 1 : 0,
  reporter: process.env["CI"] ? "github" : "list",
  // Keep a trace and screenshot of every failure, so a one-off failure can be read afterwards.
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  // ast-grep-ignore: glossary-avoided-terms
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // Pixel 5 runs on Chromium.
    { name: "mobile", use: { ...devices["Pixel 5"] } },
  ],
  ...(externalBaseUrl
    ? {}
    : {
        webServer: {
          command: "node scripts/e2e-server.ts",
          url: baseURL,
          reuseExistingServer: false,
          // The server builds a fresh export before it listens.
          timeout: 300_000,
          env: { E2E_PORT: String(e2ePort) },
        },
      }),
});
