import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkDatabase, openDatabase, type DatabaseConnection } from "./db";

let dir: string;
let connection: DatabaseConnection;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "db-integration-"));
  connection = openDatabase(join(dir, "test.db"));
});

afterAll(() => {
  connection.sqlite.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("openDatabase", () => {
  it("sets WAL journal mode", () => {
    expect(connection.sqlite.pragma("journal_mode", { simple: true })).toBe("wal");
  });

  it("turns foreign keys on", () => {
    expect(connection.sqlite.pragma("foreign_keys", { simple: true })).toBe(1);
  });

  it("sets a 5 second busy timeout", () => {
    expect(connection.sqlite.pragma("busy_timeout", { simple: true })).toBe(5000);
  });

  it("creates the parent folder of the database file when missing", () => {
    const nested = openDatabase(join(dir, "nested", "deeper", "x.db"));
    expect(checkDatabase(nested)).toEqual({ ok: true });
    nested.sqlite.close();
  });
});

describe("checkDatabase", () => {
  it("reports ok for a reachable database", () => {
    expect(checkDatabase(connection)).toEqual({ ok: true });
  });

  it("reports the error when the database is unreachable", () => {
    const closed = openDatabase(join(dir, "closed.db"));
    closed.sqlite.close();
    const result = checkDatabase(closed);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.length).toBeGreaterThan(0);
  });
});
