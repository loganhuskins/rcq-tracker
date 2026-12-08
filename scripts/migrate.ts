// Applies committed migrations from ./drizzle to DATABASE_PATH. Never runs implicitly.
// Run through `pnpm db:migrate`, which loads .env.local first.
import { existsSync } from "node:fs";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { openDatabase } from "../src/lib/db.ts";
import { loadConfigOrExit } from "./load-config.ts";

const { databasePath } = loadConfigOrExit();

const migrationsFolder = "./drizzle";
if (!existsSync(migrationsFolder)) {
  console.log("No migrations to apply (./drizzle does not exist yet).");
  process.exit(0);
}

const { sqlite, db } = openDatabase(databasePath);
migrate(db, { migrationsFolder });
sqlite.close();
console.log(`Migrations applied to ${databasePath}`);
