import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { errorMessage } from "./error-message.ts";
import { loadConfig } from "./env.ts";

export type DatabaseConnection = {
  sqlite: Database.Database;
  db: ReturnType<typeof drizzle>;
};

type DatabaseCheck = { ok: true } | { ok: false; error: string };

const BUSY_TIMEOUT_MS = 5000;

/** Open a SQLite file with the pragmas every connection needs (they are per-connection). */
export function openDatabase(path: string): DatabaseConnection {
  mkdirSync(dirname(path), { recursive: true });
  const sqlite = new Database(path, { timeout: BUSY_TIMEOUT_MS });
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma(`busy_timeout = ${BUSY_TIMEOUT_MS}`);
  return { sqlite, db: drizzle({ client: sqlite }) };
}

/** Run `SELECT 1`; unreachable databases come back as a result, not a throw. */
export function checkDatabase(connection: DatabaseConnection): DatabaseCheck {
  try {
    connection.sqlite.prepare("SELECT 1").get();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

declare global {
  // Kept on globalThis so Next.js dev hot reloads reuse one connection.
  var appDatabase: DatabaseConnection | undefined;
}

type ConnectResult = { ok: true; connection: DatabaseConnection } | { ok: false; error: string };

/**
 * The one connection for this process, opened from validated env on first use. A bad
 * configuration or an unopenable file comes back as a result, for callers (the health route)
 * that report it instead of failing.
 */
export function connectDatabase(): ConnectResult {
  const existing = globalThis.appDatabase;
  if (existing) return { ok: true, connection: existing };
  const config = loadConfig(process.env);
  if (!config.ok) return { ok: false, error: config.error };
  try {
    const connection = openDatabase(config.config.databasePath);
    globalThis.appDatabase = connection;
    return { ok: true, connection };
  } catch (error) {
    // better-sqlite3 throws when the file cannot be opened; this is the boundary that converts it.
    return { ok: false, error: errorMessage(error) };
  }
}

/** The connection for code that cannot continue without one: throws if it cannot be had. */
export function getDatabase(): DatabaseConnection {
  const result = connectDatabase();
  if (!result.ok) throw new Error(result.error);
  return result.connection;
}
