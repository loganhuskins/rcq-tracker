import { describe, expect, it } from "vitest";
import { formatEnvErrors, loadConfig, parseEnv } from "./env";

describe("formatEnvErrors", () => {
  it("lists one bad variable per line under a heading", () => {
    expect(formatEnvErrors(["PORT: bad", "DATABASE_PATH: missing"])).toBe(
      "Invalid environment:\n  - PORT: bad\n  - DATABASE_PATH: missing",
    );
  });
});

describe("loadConfig", () => {
  it("returns the config for a valid env", () => {
    expect(loadConfig({ DATABASE_PATH: "/tmp/x.db" })).toEqual({
      ok: true,
      config: { databasePath: "/tmp/x.db", port: 3000, e2ePort: 3100 },
    });
  });

  it("returns the formatted problem instead of throwing for an invalid env", () => {
    const result = loadConfig({ NODE_ENV: "production" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("DATABASE_PATH");
  });
});

describe("parseEnv in development", () => {
  it("needs no variables and falls back to defaults", () => {
    const result = parseEnv({ NODE_ENV: "development" });
    expect(result).toEqual({
      ok: true,
      config: { databasePath: "./data/dev.db", port: 3000, e2ePort: 3100 },
    });
  });

  it("treats an unset NODE_ENV as development", () => {
    expect(parseEnv({}).ok).toBe(true);
  });

  it("reads provided values", () => {
    const result = parseEnv({
      DATABASE_PATH: "/tmp/x.db",
      PORT: "3456",
      E2E_PORT: "3457",
    });
    expect(result).toEqual({
      ok: true,
      config: { databasePath: "/tmp/x.db", port: 3456, e2ePort: 3457 },
    });
  });
});

describe("parseEnv in production", () => {
  it("requires DATABASE_PATH and names it in the error", () => {
    const result = parseEnv({ NODE_ENV: "production" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain("DATABASE_PATH");
    }
  });

  it("defaults the ports when DATABASE_PATH is set", () => {
    const result = parseEnv({ NODE_ENV: "production", DATABASE_PATH: "/data/app.db" });
    expect(result).toEqual({
      ok: true,
      config: { databasePath: "/data/app.db", port: 3000, e2ePort: 3100 },
    });
  });
});

describe("parseEnv invalid values", () => {
  it.each(["abc", "0", "70000", "3000.5", ""])("rejects PORT=%j and names PORT", (port) => {
    const result = parseEnv({ PORT: port });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join("\n")).toContain("PORT");
  });

  it("rejects an invalid E2E_PORT and names E2E_PORT", () => {
    const result = parseEnv({ E2E_PORT: "nope" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join("\n")).toContain("E2E_PORT");
  });

  it("reports every bad variable at once", () => {
    const result = parseEnv({ NODE_ENV: "production", PORT: "x", E2E_PORT: "y" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const text = result.errors.join("\n");
      expect(text).toContain("DATABASE_PATH");
      expect(text).toContain("PORT");
      expect(text).toContain("E2E_PORT");
    }
  });
});

describe("port defaults", () => {
  it("uses the given defaults when PORT and E2E_PORT are unset", () => {
    const result = parseEnv({}, { port: 3200, e2ePort: 3650 });
    expect(result.ok && [result.config.port, result.config.e2ePort]).toEqual([3200, 3650]);
  });

  it("lets PORT and E2E_PORT override the given defaults", () => {
    const result = parseEnv({ PORT: "4000", E2E_PORT: "4100" }, { port: 3200, e2ePort: 3650 });
    expect(result.ok && [result.config.port, result.config.e2ePort]).toEqual([4000, 4100]);
  });
});
