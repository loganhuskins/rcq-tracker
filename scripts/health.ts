// Calls this checkout's health endpoint on the configured PORT; exits non-zero when unhealthy.
// Run through `pnpm health`, which loads .env.local first.
import { errorMessage } from "../src/lib/error-message.ts";
import { loadConfigOrExit } from "./load-config.ts";

const url = `http://localhost:${loadConfigOrExit().port}/api/health`;
try {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  const body = await response.text();
  console.log(`${response.status} ${body}`);
  process.exit(response.ok ? 0 : 1);
} catch (error) {
  console.error(`Could not reach ${url}: ${errorMessage(error)}`);
  process.exit(1);
}
