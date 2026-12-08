import { z } from "zod";

const DEV_DATABASE_PATH = "./data/dev.db";

const portSchema = (defaultPort: number) =>
  z.coerce.number().int().min(1).max(65535).default(defaultPort);

type PortDefaults = { port: number; e2ePort: number };

/** The ports used when `PORT` / `E2E_PORT` are unset. The Integration checkout keeps these. */
export const DEFAULT_PORTS: PortDefaults = { port: 3000, e2ePort: 3100 };

const baseShape = (defaults: PortDefaults) => ({
  PORT: portSchema(defaults.port),
  E2E_PORT: portSchema(defaults.e2ePort),
});

/** Env variable names to the camelCase config the rest of the App reads. */
const toConfig = (env: { DATABASE_PATH: string; PORT: number; E2E_PORT: number }) => ({
  databasePath: env.DATABASE_PATH,
  port: env.PORT,
  e2ePort: env.E2E_PORT,
});

const developmentSchema = (defaults: PortDefaults) =>
  z
    .object({
      ...baseShape(defaults),
      DATABASE_PATH: z.string().min(1).default(DEV_DATABASE_PATH),
    })
    .transform(toConfig);

const productionSchema = (defaults: PortDefaults) =>
  z
    .object({
      ...baseShape(defaults),
      DATABASE_PATH: z.string().min(1),
    })
    .transform(toConfig);

/** The validated settings, derived from the schema so the two cannot drift. */
type Config = z.output<ReturnType<typeof developmentSchema>>;

type ParseEnvResult = { ok: true; config: Config } | { ok: false; errors: string[] };

/**
 * Parse an env object into a typed config. Pure: pass `process.env` at the edge.
 * Production (NODE_ENV=production) requires DATABASE_PATH; anything else is development.
 * An empty string counts as invalid, not unset. `portDefaults` replaces 3000/3100 when the
 * ports are unset (see `src/lib/checkout-ports.ts`).
 */
export function parseEnv(
  env: Record<string, string | undefined>,
  portDefaults: PortDefaults = DEFAULT_PORTS,
): ParseEnvResult {
  const schema =
    env["NODE_ENV"] === "production"
      ? productionSchema(portDefaults)
      : developmentSchema(portDefaults);
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map(
        (issue) => `${issue.path.join(".") || "env"}: ${issue.message}`,
      ),
    };
  }
  return { ok: true, config: parsed.data };
}

/** The message that names every bad variable, one per line. */
export function formatEnvErrors(errors: string[]): string {
  return `Invalid environment:\n${errors.map((error) => `  - ${error}`).join("\n")}`;
}

type LoadConfigResult = { ok: true; config: Config } | { ok: false; error: string };

/** Parse an env object and report a bad one as a formatted message, not a throw. */
export function loadConfig(
  env: Record<string, string | undefined>,
  portDefaults: PortDefaults = DEFAULT_PORTS,
): LoadConfigResult {
  const result = parseEnv(env, portDefaults);
  return result.ok ? result : { ok: false, error: formatEnvErrors(result.errors) };
}

let cached: Config | undefined;

/**
 * The validated config for this process. Throws once, at first use, naming every bad variable:
 * an App that cannot read its configuration must not start. Code that has to report a bad
 * configuration instead (the health route) calls `loadConfig(process.env)`.
 */
export function getConfig(): Config {
  if (cached) return cached;
  const result = loadConfig(process.env);
  if (!result.ok) throw new Error(result.error);
  cached = result.config;
  return cached;
}
