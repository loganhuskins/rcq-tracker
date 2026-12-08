import { defineConfig } from "drizzle-kit";
import { parseEnv } from "../src/lib/env.ts";

const parsed = parseEnv(process.env);
if (!parsed.ok) {
  throw new Error(`Invalid environment:\n${parsed.errors.join("\n")}`);
}

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/lib/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: parsed.config.databasePath },
});
