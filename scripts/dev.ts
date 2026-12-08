// Starts `next dev` on this checkout's PORT (from .env.local or the default).
// Run through `pnpm dev`, which loads .env.local first.
import { loadConfigOrExit } from "./load-config.ts";
import { runNextDev } from "./run-next-dev.ts";

runNextDev(loadConfigOrExit().port);
