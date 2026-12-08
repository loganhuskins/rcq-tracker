import { describe, expect, it } from "vitest";
import { formatEnvErrors, loadConfig, parseEnv } from "./env";

describe("formatEnvErrors", () => {
  it("lists one bad variable per line under a heading", () => {
    expect(formatEnvErrors(["PORT: bad", "E2E_PORT: bad"])).toBe(
      "Invalid environment:\n  - PORT: bad\n  - E2E_PORT: bad",
    );
  });
});

describe("loadConfig", () => {
  it("needs no variables and falls back to the default ports", () => {
    expect(loadConfig({})).toEqual({
      ok: true,
      config: { port: 3000, e2ePort: 3100, basePath: "", fixtureRoute: false },
    });
  });

  it("returns the formatted problem instead of throwing for an invalid env", () => {
    const result = loadConfig({ PORT: "x" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Invalid environment:\n  - PORT");
  });
});

describe("parseEnv", () => {
  it("reads provided ports", () => {
    expect(parseEnv({ PORT: "3456", E2E_PORT: "3457" })).toEqual({
      ok: true,
      config: { port: 3456, e2ePort: 3457, basePath: "", fixtureRoute: false },
    });
  });

  it("needs nothing in production either", () => {
    expect(parseEnv({ NODE_ENV: "production" }).ok).toBe(true);
  });

  it.each(["abc", "0", "70000", "3000.5", ""])("rejects PORT=%j and names PORT", (port) => {
    const result = parseEnv({ PORT: port });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join("\n")).toContain("PORT");
  });

  it("reports every bad variable at once", () => {
    const result = parseEnv({ PORT: "x", E2E_PORT: "y" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors).toHaveLength(2);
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

describe("E2E_FIXTURE", () => {
  it("leaves the fixture route out unless it is 1", () => {
    expect(parseEnv({})).toMatchObject({ ok: true, config: { fixtureRoute: false } });
    expect(parseEnv({ E2E_FIXTURE: "" })).toMatchObject({
      ok: true,
      config: { fixtureRoute: false },
    });
    expect(parseEnv({ E2E_FIXTURE: "1" })).toMatchObject({
      ok: true,
      config: { fixtureRoute: true },
    });
  });

  it.each(["true", "0", "yes"])("rejects %j and names E2E_FIXTURE", (value) => {
    const result = parseEnv({ E2E_FIXTURE: value });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join("\n")).toContain("E2E_FIXTURE");
  });
});

describe("BASE_PATH", () => {
  it("is empty, the root, when unset or empty", () => {
    expect(parseEnv({})).toMatchObject({ ok: true, config: { basePath: "" } });
    expect(parseEnv({ BASE_PATH: "" })).toMatchObject({ ok: true, config: { basePath: "" } });
  });

  it.each(["/my-app", "/docs/my-app"])("accepts %s", (basePath) => {
    expect(parseEnv({ BASE_PATH: basePath })).toMatchObject({ ok: true, config: { basePath } });
  });

  it.each(["my-app", "/my-app/", "/", "/my app", "//my-app"])(
    "rejects %j and names BASE_PATH",
    (value) => {
      const result = parseEnv({ BASE_PATH: value });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors.join("\n")).toContain("BASE_PATH");
    },
  );
});
