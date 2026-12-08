// Starts the e2e dev server on a fresh, migrated database.
// Playwright's `webServer` runs this; the database is reset each run because e2e data persists.
import { rmSync } from "node:fs";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { openDatabase } from "../src/lib/db.ts";
import { loadConfigOrExit } from "./load-config.ts";
import { runNextDev } from "./run-next-dev.ts";

const { databasePath, e2ePort } = loadConfigOrExit();

for (const suffix of ["", "-wal", "-shm"]) {
  rmSync(`${databasePath}${suffix}`, { force: true });
}
const { sqlite, db } = openDatabase(databasePath);
migrate(db, { migrationsFolder: "./drizzle" });
sqlite.close();

runNextDev(e2ePort);
