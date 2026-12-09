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
  venue: "mana-refuge",
  format: "Standard",
};
const venue = {
  id: "mana-refuge",
  name: "The Mana Refuge",
  city: "Lawton",
  state: "OK",
  address: "1421 NW Great Plains Blvd, Lawton, OK 73505",
};
const venueName = 'venue "mana-refuge"';
const rcqName = 'rcq "mana-refuge-2026-12-19"';

type Overrides = {
  rcq?: object;
  venue?: object;
  extraVenues?: unknown[];
  round?: object;
  rc?: object;
  extraRounds?: object[];
  extraRcs?: unknown[];
  extraSpotlights?: object[];
};

function data(overrides: Overrides = {}) {
  return {
    rounds: [{ ...round, ...overrides.round }, ...(overrides.extraRounds ?? [])],
    rcs: [{ ...rc, ...overrides.rc }, ...(overrides.extraRcs ?? [])],
    spotlights: overrides.extraSpotlights ?? [],
    venues: [{ ...venue, ...overrides.venue }, ...(overrides.extraVenues ?? [])],
    rcqs: [{ ...rcq, ...overrides.rcq }],
  };
}

/** The message lines of a rejection; fails the test when the data was accepted. */
function problemsOf(raw: unknown): string[] {
  const result = parseScheduleData(raw);
  if (result.ok) throw new Error("expected the data to be rejected");
  return result.message.split("\n");
}

describe("parseScheduleData", () => {
  it("accepts valid data and defaults the timezone to America/Chicago", () => {
    const result = parseScheduleData(data());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.rcqs[0]?.timezone).toBe("America/Chicago");
      expect(result.data.rcqs[0]?.time).toEqual({ kind: "announced", start: "13:00" });
      expect(result.data.rcqs[0]?.tentative).toBeUndefined();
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

  it("rejects input that is not the expected shape", () => {
    expect(parseScheduleData(null).ok).toBe(false);
  });

  it("trims text fields", () => {
    const result = parseScheduleData(data({ venue: { name: "  The Mana Refuge  " } }));
    expect(result.ok && result.data.rcqs[0]?.venue).toBe("The Mana Refuge");
  });
});

describe("field validation", () => {
  it.each([
    ["an unknown format", { format: "Vintage" }, "format"],
    ["a bad date", { date: "2026-02-30" }, "date"],
    ["a malformed date", { date: "12/19/2026" }, "date"],
    ["a bad time", { startTime: "25:00" }, "startTime"],
    ["a negative fee", { fee: -1 }, "fee"],
    ["a fee with three decimals", { fee: 12.345 }, "fee"],
    ["an end time before the start", { endTime: "12:00" }, "endTime"],
    ["a non-web link", { link: "javascript:alert(1)" }, "link"],
    ["an ftp link", { link: "ftp://example.com/event" }, "link"],
  ])("rejects an RCQ with %s, naming the entry and the field", (_name, override, field) => {
    const lines = problemsOf(data({ rcq: override }));
    expect(lines).toHaveLength(1);
    expect(lines[0]?.startsWith(`${rcqName}: ${field} `)).toBe(true);
  });

  it.each([
    ["an unknown timezone", { timezone: "Mars/Olympus" }, "timezone"],
    ["a lower-case timezone", { timezone: "america/chicago" }, "timezone"],
    ["a legacy timezone alias", { timezone: "US/Central" }, "timezone"],
    ["an abbreviation as timezone", { timezone: "EST" }, "timezone"],
    ["a blank name", { name: "   " }, "name"],
    ["a blank address", { address: "" }, "address"],
  ])("rejects a venue with %s, naming the venue and the field", (_name, override, field) => {
    const lines = problemsOf(data({ venue: override }));
    expect(lines).toHaveLength(1);
    expect(lines[0]?.startsWith(`${venueName}: ${field} `)).toBe(true);
  });

  it("keeps an end time after the start", () => {
    const result = parseScheduleData(data({ rcq: { endTime: "21:00" } }));
    expect(result.ok && result.data.rcqs[0]?.time).toEqual({
      kind: "announced",
      start: "13:00",
      end: "21:00",
    });
  });

  it("accepts an RCQ whose start time is not announced: its time is TBA", () => {
    const { startTime: _left, ...unannounced } = rcq;
    const result = parseScheduleData({ ...data(), rcqs: [unannounced] });
    expect(result.ok && result.data.rcqs[0]?.time).toEqual({ kind: "tba" });
  });

  it("rejects an end time without a start time, saying to leave both out", () => {
    const { startTime: _left, ...unannounced } = rcq;
    expect(problemsOf({ ...data(), rcqs: [{ ...unannounced, endTime: "21:00" }] })).toEqual([
      `${rcqName}: endTime needs a startTime; leave both out until the start time is announced`,
    ]);
  });

  it("accepts tentative: true, for a date that is not final", () => {
    const result = parseScheduleData(data({ rcq: { tentative: true } }));
    expect(result.ok && result.data.rcqs[0]?.tentative).toBe(true);
  });

  it("rejects tentative: false, saying to leave it out", () => {
    expect(problemsOf(data({ rcq: { tentative: false } }))).toEqual([
      `${rcqName}: tentative must be true, or left out when the date is final`,
    ]);
  });

  it("accepts a fee with two decimals, a zero fee, and http and https links", () => {
    expect(parseScheduleData(data({ rcq: { fee: 12.5 } })).ok).toBe(true);
    expect(parseScheduleData(data({ rcq: { fee: 0 } })).ok).toBe(true);
    expect(parseScheduleData(data({ rcq: { link: "http://example.com/e" } })).ok).toBe(true);
    expect(parseScheduleData(data({ rcq: { link: "https://example.com/e" } })).ok).toBe(true);
  });

  it("rejects an unknown key, naming the entry and the key", () => {
    const lines = problemsOf(data({ rcq: { endtime: "18:00" } }));
    expect(lines).toHaveLength(1);
    expect(lines[0]?.startsWith(`${rcqName}: `)).toBe(true);
    expect(lines[0]).toContain("endtime");
  });

  it("rejects an RC link that is not http or https", () => {
    const lines = problemsOf(data({ rc: { link: "file:///etc/passwd" } }));
    expect(lines).toHaveLength(1);
    expect(lines[0]?.startsWith('rc "louisville": link ')).toBe(true);
  });

  it("rejects a Round that ends before it starts", () => {
    const lines = problemsOf(data({ round: { endDate: "2026-12-01" } }));
    expect(lines).toHaveLength(1);
    expect(lines[0]?.startsWith('round "round-3": endDate ')).toBe(true);
  });

  it("rejects a National event whose last day precedes its first", () => {
    const lines = problemsOf(data({ rc: { lastDay: "2027-04-01" } }));
    expect(lines).toHaveLength(1);
    expect(lines[0]?.startsWith('rc "louisville": lastDay ')).toBe(true);
  });
});

describe("references between entries", () => {
  it("rejects an RCQ naming a missing Round", () => {
    const lines = problemsOf(data({ rcq: { round: "round-9" } }));
    expect(lines).toEqual([`${rcqName}: round "round-9" does not exist`]);
  });

  it("rejects a Round feeding a missing RC", () => {
    const lines = problemsOf(data({ round: { feeds: ["nowhere"] } }));
    expect(lines).toEqual(['round "round-3": feeds "nowhere", which is not a listed RC']);
  });

  it("rejects an RCQ dated outside its Round, inclusive of the end dates", () => {
    for (const date of ["2026-12-11", "2027-03-08"]) {
      const lines = problemsOf(data({ rcq: { date } }));
      expect(lines).toHaveLength(1);
      expect(lines[0]?.startsWith(`${rcqName}: date `)).toBe(true);
    }
    for (const date of ["2026-12-12", "2027-03-07"]) {
      expect(parseScheduleData(data({ rcq: { date } })).ok).toBe(true);
    }
  });

  it("rejects an RC fed by more than one Round", () => {
    const other = { ...round, id: "round-4", startDate: "2027-03-08", endDate: "2027-06-01" };
    const lines = problemsOf(data({ extraRounds: [other] }));
    expect(lines).toHaveLength(1);
    expect(lines[0]?.startsWith('rc "louisville": ')).toBe(true);
    expect(lines[0]).toContain("round-3");
    expect(lines[0]).toContain("round-4");
  });

  it("rejects duplicate Round ids", () => {
    const lines = problemsOf(data({ extraRounds: [{ ...round, feeds: [] }] }));
    expect(lines).toHaveLength(1);
    expect(lines[0]?.startsWith('round "round-3": id ')).toBe(true);
  });

  it("rejects an id reused across RCs, Spotlights and RCQs", () => {
    const spotlight = { ...rc, id: "louisville" };
    const lines = problemsOf(data({ extraSpotlights: [spotlight] }));
    expect(lines).toHaveLength(1);
    expect(lines[0]?.startsWith('spotlight "louisville": id ')).toBe(true);

    const sameAsRcq = problemsOf(data({ rcq: { id: "louisville" } }));
    expect(sameAsRcq).toHaveLength(1);
    expect(sameAsRcq[0]?.startsWith('rcq "louisville": id ')).toBe(true);
  });
});

describe("ids and links that end up in calendar files", () => {
  const badIds = ["has,comma", "has space", "Upper", "line\nbreak", "-lead", "trail-", "a--b", ""];

  it.each(badIds)("rejects the id %j on every kind of entry", (id) => {
    const spotlight = {
      id: "s",
      title: "Seattle, WA",
      firstDay: "2027-04-24",
      lastDay: "2027-04-25",
    };
    expect(parseScheduleData(data({ rcq: { id } })).ok).toBe(false);
    expect(parseScheduleData(data({ rc: { id }, round: { feeds: [] } })).ok).toBe(false);
    expect(parseScheduleData(data({ round: { id }, rcq: { round: id } })).ok).toBe(false);
    expect(parseScheduleData(data({ extraSpotlights: [{ ...spotlight, id }] })).ok).toBe(false);
  });

  it("names the rule in the message", () => {
    expect(problemsOf(data({ rcq: { id: "has,comma" } }))).toEqual([
      'rcq "has,comma": id must be a lowercase slug: words joined by single hyphens',
    ]);
  });

  it.each(["https://example.com/a b", "https://example.com/é", "https://example.com/a\tb"])(
    "rejects the link %j, which is not percent-encoded",
    (link) => {
      expect(parseScheduleData(data({ rcq: { link } })).ok).toBe(false);
      expect(parseScheduleData(data({ rc: { link } })).ok).toBe(false);
    },
  );

  it("accepts a percent-encoded link", () => {
    expect(parseScheduleData(data({ rcq: { link: "https://example.com/a%20b?x=1" } })).ok).toBe(
      true,
    );
  });
});

describe("error reporting", () => {
  it("does not also report references to an invalid Round", () => {
    const lines = problemsOf(data({ round: { endDate: "2026-12-01" } }));
    expect(lines).toHaveLength(1);
    expect(lines.join("\n")).not.toContain("does not exist");
  });

  it("does not also report feeds naming an invalid RC", () => {
    const lines = problemsOf(data({ rc: { lastDay: "2027-04-01" } }));
    expect(lines).toHaveLength(1);
    expect(lines.join("\n")).not.toContain("not a listed RC");
  });

  it("gives a clean message for an entry that is not an object", () => {
    const lines = problemsOf(data({ extraRcs: ["oops"] }));
    expect(lines).toHaveLength(1);
    expect(lines[0]?.startsWith("rc #1: ")).toBe(true);
    expect(lines[0]).not.toMatch(/ {2}|: $/);
  });
});

describe("venues", () => {
  it("gives an RCQ its venue's name, city, state, address and timezone", () => {
    const result = parseScheduleData(
      data({ venue: { timezone: "America/Denver" }, rcq: { fee: 25 } }),
    );
    expect(result.ok && result.data.rcqs[0]).toEqual({
      id: "mana-refuge-2026-12-19",
      round: "round-3",
      date: "2026-12-19",
      time: { kind: "announced", start: "13:00" },
      venue: "The Mana Refuge",
      city: "Lawton",
      state: "OK",
      address: "1421 NW Great Plains Blvd, Lawton, OK 73505",
      timezone: "America/Denver",
      format: "Standard",
      fee: 25,
      invites: 1,
    });
  });

  it("gives an RCQ the two Invites it lists", () => {
    const result = parseScheduleData(data({ rcq: { invites: 2 } }));
    expect(result.ok && result.data.rcqs[0]?.invites).toBe(2);
  });

  it.each([0, 3, 1.5, "2"])("rejects %j Invites: an RCQ awards 1 or 2", (invites) => {
    expect(problemsOf(data({ rcq: { invites } }))).toEqual([`${rcqName}: invites must be 1 or 2`]);
  });

  it("rejects premium on a venue, which the data no longer lists, pointing at invites", () => {
    expect(problemsOf(data({ venue: { premium: true } }))).toEqual([
      `${venueName}: premium is no longer recorded; give each RCQ its invites (1 or 2) instead`,
    ]);
  });

  it("rejects premium on an RCQ, pointing at invites", () => {
    expect(problemsOf(data({ rcq: { premium: true } }))).toEqual([
      `${rcqName}: premium is no longer recorded; give each RCQ its invites (1 or 2) instead`,
    ]);
  });

  it("rejects an RCQ naming a venue that is not listed", () => {
    expect(problemsOf(data({ rcq: { venue: "nowhere" } }))).toEqual([
      `${rcqName}: venue "nowhere" is not a listed venue`,
    ]);
  });

  it("rejects an RCQ that restates venue details", () => {
    const lines = problemsOf(data({ rcq: { city: "Lawton" } }));
    expect(lines).toHaveLength(1);
    expect(lines[0]?.startsWith(`${rcqName}: `)).toBe(true);
    expect(lines[0]).toContain("city");
  });

  it("rejects two venues with the same id", () => {
    expect(problemsOf(data({ extraVenues: [venue] }))).toEqual([
      `${venueName}: id is used by another venue`,
    ]);
  });

  it.each(["Mana Refuge", "mana_refuge", "mana-refuge-"])("rejects the venue id %j", (id) => {
    const lines = problemsOf(data({ venue: { id } }));
    expect(lines).toEqual([
      `venue ${JSON.stringify(id)}: id must be a lowercase slug: words joined by single hyphens`,
      `${rcqName}: venue "mana-refuge" is not a listed venue`,
    ]);
  });

  it("reports a bad venue once, not again for the RCQs that name it", () => {
    const lines = problemsOf(data({ venue: { state: "" } }));
    expect(lines).toHaveLength(1);
    expect(lines[0]?.startsWith(`${venueName}: state `)).toBe(true);
  });

  it.each(["", "  mana-refuge ", "The Mana Refuge"])(
    "rejects an RCQ whose venue is %j, not a venue id",
    (reference) => {
      const lines = problemsOf(data({ rcq: { venue: reference } }));
      expect(lines).toHaveLength(1);
      expect(lines[0]?.startsWith(`${rcqName}: venue `)).toBe(true);
    },
  );

  it("still checks the id and Round of an RCQ whose venue is bad", () => {
    const lines = problemsOf(
      data({ venue: { timezone: "US/Central" }, rcq: { round: "round-9", id: "louisville" } }),
    );
    expect(lines).toHaveLength(3);
    expect(lines[0]?.startsWith(`${venueName}: timezone `)).toBe(true);
    expect(lines).toContain('rcq "louisville": id is already used by rc "louisville"');
    expect(lines).toContain('rcq "louisville": round "round-9" does not exist');
  });

  it("accepts a venue's locatorStoreId and rejects one that is not a positive whole number", () => {
    expect(parseScheduleData(data({ venue: { locatorStoreId: 23469 } })).ok).toBe(true);
    expect(problemsOf(data({ venue: { locatorStoreId: 0 } }))[0]).toContain(
      `${venueName}: locatorStoreId`,
    );
    expect(problemsOf(data({ venue: { locatorStoreId: "23469" } }))[0]).toContain(
      `${venueName}: locatorStoreId`,
    );
  });

  it("also returns the entries as listed: venues once, and each RCQ naming its venue by id", () => {
    const result = parseScheduleData(data({ venue: { locatorStoreId: 23469 } }));
    if (!result.ok) throw new Error(result.message);
    expect(result.entries.venues).toEqual([
      { ...venue, timezone: "America/Chicago", locatorStoreId: 23469 },
    ]);
    expect(result.entries.rcqs.map((listed) => [listed.id, listed.venue])).toEqual([
      ["mana-refuge-2026-12-19", "mana-refuge"],
    ]);
    expect(result.entries.rounds).toEqual(result.data.rounds);
    // The page's RCQs do not carry the store id.
    expect(result.data.rcqs[0]).not.toHaveProperty("locatorStoreId");
  });

  it("accepts a venue no RCQ uses yet", () => {
    const spare = { ...venue, id: "spare-venue", name: "Spare" };
    expect(parseScheduleData(data({ extraVenues: [spare] })).ok).toBe(true);
  });
});
