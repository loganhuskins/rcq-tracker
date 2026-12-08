// Shared by the scripts: read the validated config from process.env, or print what is wrong and exit.
import { checkoutPortDefaults } from "../src/lib/checkout-ports.ts";
import { loadConfig } from "../src/lib/env.ts";

export function loadConfigOrExit() {
  const result = loadConfig(process.env, checkoutPortDefaults(process.cwd()));
  if (!result.ok) {
    console.error(result.error);
    process.exit(1);
  }
  return result.config;
}
