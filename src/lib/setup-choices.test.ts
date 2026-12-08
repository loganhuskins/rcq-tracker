import { describe, expect, it } from "vitest";
import { resolveChoices } from "./setup-choices";

const none = { interactive: false };
const noRecord = null;

describe("resolveChoices", () => {
  it("defaults a bare name to a Server App with no terminal", () => {
    expect(resolveChoices({ ...none, name: "my-app" }, false, noRecord)).toEqual({
      kind: "settled",
      choices: { name: "my-app", profile: "server", hosting: null },
      unchanged: false,
    });
  });

  it("accepts the Server Profile as a flag", () => {
    const result = resolveChoices({ ...none, name: "my-app", profile: "server" }, false, noRecord);
    expect(result).toMatchObject({ kind: "settled", choices: { profile: "server" } });
  });

  it("settles a Static choice with hosting", () => {
    const result = resolveChoices(
      { ...none, name: "my-app", profile: "static", hosting: "github-pages" },
      false,
      noRecord,
    );
    expect(result).toMatchObject({
      kind: "settled",
      choices: { name: "my-app", profile: "static", hosting: "github-pages" },
    });
  });

  it("errors with no terminal when the name is missing, showing an example", () => {
    const result = resolveChoices(none, false, noRecord);
    expect(result).toMatchObject({ kind: "error" });
    if (result.kind === "error") {
      expect(result.error).toContain("Usage: pnpm init:project <name>");
      expect(result.error).toContain("pnpm init:project my-app --profile static --hosting");
    }
  });

  it("errors with no terminal when Static has no hosting, naming the flag", () => {
    const result = resolveChoices({ ...none, name: "my-app", profile: "static" }, false, noRecord);
    expect(result).toMatchObject({ kind: "error" });
    if (result.kind === "error") {
      expect(result.error).toContain("--hosting");
      expect(result.error).toContain("pnpm init:project my-app --profile static --hosting");
    }
  });

  it("asks for every missing choice in a terminal", () => {
    expect(resolveChoices(none, true, noRecord)).toEqual({
      kind: "ask",
      missing: "name",
    });
    expect(resolveChoices({ ...none, name: "my-app" }, true, noRecord)).toEqual({
      kind: "ask",
      missing: "profile",
    });
    expect(resolveChoices({ ...none, name: "my-app", profile: "static" }, true, noRecord)).toEqual({
      kind: "ask",
      missing: "hosting",
    });
  });

  it("asks with --interactive even without a terminal", () => {
    expect(resolveChoices({ interactive: true, name: "my-app" }, false, noRecord)).toEqual({
      kind: "ask",
      missing: "profile",
    });
  });

  it("rejects a blank Profile flag as invalid", () => {
    const result = resolveChoices({ ...none, name: "my-app", profile: "" }, false, noRecord);
    expect(result).toMatchObject({ kind: "error" });
    if (result.kind === "error") expect(result.error).toContain("Invalid Profile");
  });

  it("asks nothing when every choice came as a flag", () => {
    const result = resolveChoices(
      { interactive: true, name: "my-app", profile: "server" },
      true,
      noRecord,
    );
    expect(result.kind).toBe("settled");
  });

  it.each([
    [{ name: "My App" }, "Invalid App name"],
    [{ name: "my-app", profile: "desktop" }, "Invalid Profile"],
    [{ name: "my-app", profile: "static", hosting: "ftp" }, "Invalid hosting"],
    [{ name: "my-app", profile: "server", hosting: "static" }, "--hosting"],
    [{ name: "my-app", hosting: "static" }, "--hosting"],
  ])("rejects %j", (flags, message) => {
    const result = resolveChoices({ ...none, ...flags }, false, noRecord);
    expect(result).toMatchObject({ kind: "error" });
    if (result.kind === "error") expect(result.error).toContain(message);
  });

  it("reports a matching record as unchanged", () => {
    const record = { name: "my-app", profile: "server" as const, hosting: null };
    expect(resolveChoices({ ...none, name: "my-app" }, false, record)).toMatchObject({
      kind: "settled",
      unchanged: true,
    });
  });

  it("errors, naming the current choices, when the record differs", () => {
    const record = { name: "my-app", profile: "static" as const, hosting: "github-pages" as const };
    const result = resolveChoices({ ...none, name: "my-app", profile: "server" }, false, record);
    expect(result).toMatchObject({ kind: "error" });
    if (result.kind === "error") {
      expect(result.error).toContain("my-app");
      expect(result.error).toContain("static");
      expect(result.error).toContain("github-pages");
    }
  });

  it("errors when only the hosting differs from the record", () => {
    const record = { name: "my-app", profile: "static" as const, hosting: "github-pages" as const };
    const result = resolveChoices(
      { ...none, name: "my-app", profile: "static", hosting: "static" },
      false,
      record,
    );
    expect(result.kind).toBe("error");
  });
});
