import { describe, expect, it } from "vitest";
import { parseScheduleData } from "./schedule-schema";

const round = {
  id: "round-3",
  label: "2026–27 · Round 3",
  startDate: "2026-12-12",
  endDate: "2027-03-07",
  feeds: ["louisville"],
};
const rc = {
  id: "louisville",
  title: "Louisville, KY",
  firstDay: "2027-04-16",
  lastDay: "2027-04-18",
};
const rcq = {
  id: "mana-refuge-2026-12-19",
  round: "round-3",
  date: "2026-12-19",
  startTime: "13:00",
  venue: "The Mana Refuge",
  city: "Lawton",
  state: "OK",
  address: "1421 NW Great Plains Blvd, Lawton, OK 73505",
  format: "Standard",
  invites: 1,
};

function data(overrides: { rcq?: object; round?: object; rc?: object } = {}) {
  return {
    rounds: [{ ...round, ...overrides.round }],
    rcs: [{ ...rc, ...overrides.rc }],
    spotlights: [],
    rcqs: [{ ...rcq, ...overrides.rcq }],
  };
}

describe("parseScheduleData", () => {
  it("accepts valid data and defaults the timezone to America/Chicago", () => {
    const result = parseScheduleData(data());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.rcqs[0]?.timezone).toBe("America/Chicago");
      expect(result.data.rcqs[0]?.endTime).toBeUndefined();
    }
  });

  it("accepts an RC with no format, venue or link", () => {
    const result = parseScheduleData(data());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.rcs[0]?.format).toBeUndefined();
      expect(result.data.rcs[0]?.venue).toBeUndefined();
    }
  });

  it.each([
    ["an unknown format", { format: "Vintage" }, "mana-refuge-2026-12-19", "format"],
    ["a bad date", { date: "2026-02-30" }, "mana-refuge-2026-12-19", "date"],
    ["a malformed date", { date: "12/19/2026" }, "mana-refuge-2026-12-19", "date"],
    ["a bad time", { startTime: "25:00" }, "mana-refuge-2026-12-19", "startTime"],
    ["invites of 3", { invites: 3 }, "mana-refuge-2026-12-19", "invites"],
    ["an unknown timezone", { timezone: "Mars/Olympus" }, "mana-refuge-2026-12-19", "timezone"],
  ])("rejects an RCQ with %s, naming the entry", (_name, override, id, field) => {
    const result = parseScheduleData(data({ rcq: override }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toContain(id);
      expect(result.message).toContain(field);
    }
  });

  it("rejects an RCQ naming a missing Round", () => {
    const result = parseScheduleData(data({ rcq: { round: "round-9" } }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toContain("mana-refuge-2026-12-19");
      expect(result.message).toContain("round-9");
    }
  });

  it("rejects a Round feeding a missing RC", () => {
    const result = parseScheduleData(data({ round: { feeds: ["nowhere"] } }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toContain("round-3");
      expect(result.message).toContain("nowhere");
    }
  });

  it("rejects a Round that ends before it starts", () => {
    const result = parseScheduleData(data({ round: { endDate: "2026-12-01" } }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("round-3");
  });

  it("rejects a National event whose last day precedes its first", () => {
    const result = parseScheduleData(data({ rc: { lastDay: "2027-04-01" } }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("louisville");
  });

  it("rejects an RCQ that ends before it starts", () => {
    const result = parseScheduleData(data({ rcq: { endTime: "12:00" } }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("mana-refuge-2026-12-19");
  });

  it("rejects input that is not the expected shape", () => {
    expect(parseScheduleData(null).ok).toBe(false);
  });
});
