import { describe, expect, it } from "vitest";
import {
  NOTES_MAX_LENGTH,
  parseTaskId,
  parseTaskInput,
  parseTaskStatus,
  TITLE_MAX_LENGTH,
} from "./task-input";

describe("parseTaskId", () => {
  it("accepts a positive integer given as form text", () => {
    expect(parseTaskId("12")).toEqual({ ok: true, id: 12 });
  });

  it.each(["", "abc", "0", "-1", "1.5", null, undefined])("rejects %j", (raw) => {
    expect(parseTaskId(raw).ok).toBe(false);
  });
});

describe("parseTaskStatus", () => {
  it("accepts open and done and nothing else", () => {
    expect(parseTaskStatus("open")).toEqual({ ok: true, status: "open" });
    expect(parseTaskStatus("done")).toEqual({ ok: true, status: "done" });
    expect(parseTaskStatus("finished").ok).toBe(false);
    expect(parseTaskStatus(null).ok).toBe(false);
  });
});

describe("parseTaskInput", () => {
  it("accepts a title and trims it", () => {
    expect(parseTaskInput({ title: "  Buy milk  ", notes: "" })).toEqual({
      ok: true,
      input: { title: "Buy milk" },
    });
  });

  it("keeps trimmed notes when given", () => {
    expect(parseTaskInput({ title: "Buy milk", notes: " semi-skimmed " })).toEqual({
      ok: true,
      input: { title: "Buy milk", notes: "semi-skimmed" },
    });
  });

  it("treats a missing title as an error on title", () => {
    const result = parseTaskInput({});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors["title"]).toBeDefined();
  });

  it("rejects an empty title", () => {
    const result = parseTaskInput({ title: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors["title"]).toBeDefined();
  });

  it("rejects a whitespace-only title", () => {
    const result = parseTaskInput({ title: "   \n " });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors["title"]).toBeDefined();
  });

  it("accepts a title at the length limit and rejects one over it", () => {
    expect(parseTaskInput({ title: "a".repeat(TITLE_MAX_LENGTH) }).ok).toBe(true);
    const result = parseTaskInput({ title: "a".repeat(TITLE_MAX_LENGTH + 1) });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors["title"]).toBeDefined();
  });

  it("rejects notes over the length limit", () => {
    expect(parseTaskInput({ title: "x", notes: "n".repeat(NOTES_MAX_LENGTH) }).ok).toBe(true);
    const result = parseTaskInput({ title: "x", notes: "n".repeat(NOTES_MAX_LENGTH + 1) });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors["notes"]).toBeDefined();
  });
});
