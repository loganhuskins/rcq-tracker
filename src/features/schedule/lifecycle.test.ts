import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lifecycle } from "./lifecycle";
import { sampleSchedule } from "./sample-rcqs.fixture";
import { realSchedule } from "./schedule-data";
import type { NationalEvent, Rcq, Schedule } from "./schedule-schema";

const ids = (events: readonly { id: string }[]): string[] => events.map((event) => event.id);

function sampleBase(): Rcq {
  const base = sampleSchedule.rcqs[0];
  if (base === undefined) throw new Error("fixture is empty");
  return base;
}

/** One RCQ, in a Round 3 stretched to the end of 2027 so any 2027 date is in the Displayed round. */
function onlyRcq(overrides: Partial<Rcq>): Schedule {
  const rounds = realSchedule.rounds.map((round) =>
    round.id === "round-3" ? { ...round, endDate: "2027-12-31" } : round,
  );
  return { ...realSchedule, rounds, rcqs: [{ ...sampleBase(), ...overrides }] };
}

/** A Round 3 RCQ with this id, date and time. */
function rcqAt(id: string, date: string, time: Rcq["time"]): Rcq {
  return { ...sampleBase(), id, date, time };
}

/** Where the single RCQ is: in exactly one of upcoming and past, or an error. */
function statusAt(data: Schedule, instant: string): "upcoming" | "past" {
  const page = lifecycle(data, new Date(instant));
  if (page.rcqs.status !== "round") throw new Error("expected a Displayed round");
  const { upcoming, past } = page.rcqs;
  if (upcoming.length + past.length !== 1) {
    throw new Error(`expected the RCQ in exactly one list, got ${upcoming.length}/${past.length}`);
  }
  return upcoming.length === 1 ? "upcoming" : "past";
}

/** The real data with Round 3 feeding only these RCs, and any extra RCs. */
function withRound3Feeds(feeds: string[], extraRcs: NationalEvent[] = []): Schedule {
  return {
    ...realSchedule,
    rounds: realSchedule.rounds.map((round) =>
      round.id === "round-3" ? { ...round, feeds } : round,
    ),
    rcs: [...realSchedule.rcs, ...extraRcs],
  };
}

describe("Displayed round", () => {
  it("is Round 3 on 2026-12-08, with the RCs sorted into earlier, Relevant and future", () => {
    const page = lifecycle(realSchedule, new Date("2026-12-08T18:00:00Z"));
    expect(page.rcqs.status).toBe("round");
    if (page.rcqs.status === "round") expect(page.rcqs.round.id).toBe("round-3");
    expect(ids(page.visibleRcs)).toEqual(["st-louis", "san-diego", "louisville", "richmond"]);
    expect(ids(page.relevantRcs)).toEqual(["louisville", "richmond"]);
    expect(ids(page.futureRcs)).toEqual(["atlanta", "milwaukee", "pittsburgh", "portland"]);
  });

  it("is still Round 2 until its end date has passed, then Round 3 the day after", () => {
    const lastDay = lifecycle(realSchedule, new Date("2026-11-30T05:59:59Z"));
    const dayAfter = lifecycle(realSchedule, new Date("2026-11-30T06:00:00Z"));
    expect(lastDay.rcqs.status === "round" && lastDay.rcqs.round.id).toBe("round-2");
    expect(dayAfter.rcqs.status === "round" && dayAfter.rcqs.round.id).toBe("round-3");
  });

  it("shows only the Displayed round's RCQs", () => {
    const roundTwoRcq: Rcq = {
      ...sampleBase(),
      id: "sample-round-2",
      round: "round-2",
      date: "2026-11-29",
    };
    const data: Schedule = { ...sampleSchedule, rcqs: [...sampleSchedule.rcqs, roundTwoRcq] };
    const roundTwo = lifecycle(data, new Date("2026-11-30T05:59:59Z")).rcqs;
    expect(roundTwo.status === "round" && ids(roundTwo.upcoming)).toEqual(["sample-round-2"]);
    expect(roundTwo.status === "round" && roundTwo.past).toEqual([]);
    const roundThree = lifecycle(data, new Date("2026-11-30T06:00:00Z")).rcqs;
    expect(roundThree.status === "round" && ids(roundThree.upcoming)).not.toContain(
      "sample-round-2",
    );
    expect(roundThree.status === "round" && ids(roundThree.past)).not.toContain("sample-round-2");
  });

  it("drops the earlier RCs once they are held, leaving the Relevant RCs and later ones", () => {
    const page = lifecycle(realSchedule, new Date("2027-02-08T18:00:00Z"));
    expect(ids(page.visibleRcs)).toEqual(["louisville", "richmond"]);
    expect(ids(page.futureRcs)).toHaveLength(4);
  });

  it("reports no Round left after the last Round ends, with the next upcoming RC visible", () => {
    const page = lifecycle(realSchedule, new Date("2027-03-08T06:00:00Z"));
    expect(page.rcqs).toEqual({ status: "no-round" });
    expect(ids(page.visibleRcs)).toEqual(["louisville"]);
    expect(page.relevantRcs).toEqual([]);
    expect(ids(page.futureRcs)).toEqual([
      "richmond",
      "atlanta",
      "milwaukee",
      "pittsburgh",
      "portland",
    ]);
  });
});

describe("RC split", () => {
  const unfed: NationalEvent = {
    id: "unfed",
    title: "Unfed, XX",
    firstDay: "2027-03-20",
    lastDay: "2027-03-21",
  };
  const now = new Date("2026-12-08T18:00:00Z");

  it("shows an unfed RC dated before the Relevant RCs in date order", () => {
    const page = lifecycle(withRound3Feeds(["louisville", "richmond"], [unfed]), now);
    expect(ids(page.visibleRcs)).toEqual([
      "st-louis",
      "san-diego",
      "unfed",
      "louisville",
      "richmond",
    ]);
    expect(ids(page.relevantRcs)).toEqual(["louisville", "richmond"]);
    expect(ids(page.futureRcs)).toEqual(["atlanta", "milwaukee", "pittsburgh", "portland"]);
  });

  it("lists each upcoming RC exactly once, in date order", () => {
    const page = lifecycle(withRound3Feeds(["louisville", "richmond"], [unfed]), now);
    const all = [...ids(page.visibleRcs), ...ids(page.futureRcs)];
    expect(all).toEqual([
      "st-louis",
      "san-diego",
      "unfed",
      "louisville",
      "richmond",
      "atlanta",
      "milwaukee",
      "pittsburgh",
      "portland",
    ]);
  });

  it("keeps a held Relevant RC out while its Round is still displayed", () => {
    const data = withRound3Feeds(["st-louis", "louisville"]);
    const page = lifecycle(data, new Date("2027-02-01T18:00:00Z"));
    expect(page.rcqs.status).toBe("round");
    expect(ids(page.relevantRcs)).toEqual(["louisville"]);
    expect(ids(page.visibleRcs)).toEqual(["san-diego", "louisville"]);
    expect(ids(page.futureRcs)).toEqual([
      "richmond",
      "atlanta",
      "milwaukee",
      "pittsburgh",
      "portland",
    ]);
  });

  it("falls back to the next upcoming RC when no Relevant RC is left", () => {
    const data = withRound3Feeds(["st-louis"]);
    const page = lifecycle(data, new Date("2027-02-01T18:00:00Z"));
    expect(page.rcqs.status).toBe("round");
    expect(page.relevantRcs).toEqual([]);
    expect(ids(page.visibleRcs)).toEqual(["san-diego"]);
    expect(ids(page.futureRcs)).toEqual([
      "louisville",
      "richmond",
      "atlanta",
      "milwaukee",
      "pittsburgh",
      "portland",
    ]);
  });
});

describe("Upcoming RCQs and Past events", () => {
  const now = new Date("2027-01-20T18:00:00Z");

  it("splits the sample RCQs into date-ordered upcoming and Past events", () => {
    const page = lifecycle(sampleSchedule, now);
    expect(page.rcqs.status).toBe("round");
    if (page.rcqs.status === "round") {
      expect(ids(page.rcqs.upcoming)).toEqual([
        "sample-later-1",
        "sample-later-2",
        "sample-later-3",
        "sample-later-4",
      ]);
      expect(ids(page.rcqs.past)).toEqual(["sample-early-1", "sample-early-2", "sample-early-3"]);
    }
  });

  it("lists every real Round 3 RCQ as upcoming on 2026-12-08, in date order", () => {
    const page = lifecycle(realSchedule, new Date("2026-12-08T18:00:00Z"));
    const upcoming = page.rcqs.status === "round" ? page.rcqs.upcoming : [];
    expect(ids(upcoming)).toHaveLength(realSchedule.rcqs.length);
    expect(upcoming.map((rcq) => rcq.date)).toEqual(upcoming.map((rcq) => rcq.date).toSorted());
    expect(ids(upcoming).slice(0, 2)).toEqual([
      "2d6-games-2026-12-12",
      "oinkers-island-2026-12-13",
    ]);
  });

  it("gives an empty list for an explicitly empty data set", () => {
    const empty: Schedule = { ...realSchedule, rcqs: [] };
    const page = lifecycle(empty, new Date("2026-12-08T18:00:00Z"));
    expect(page.rcqs.status === "round" && page.rcqs.upcoming).toEqual([]);
    expect(page.rcqs.status === "round" && page.rcqs.past).toEqual([]);
  });

  it("is upcoming until 23:59:59 on its date in America/Chicago, past from local midnight", () => {
    const data = onlyRcq({ date: "2026-12-19", timezone: "America/Chicago" });
    expect(statusAt(data, "2026-12-20T05:59:59Z")).toBe("upcoming");
    expect(statusAt(data, "2026-12-20T06:00:00Z")).toBe("past");
  });

  it("does the same in America/Los_Angeles", () => {
    const data = onlyRcq({ date: "2026-12-19", timezone: "America/Los_Angeles" });
    expect(statusAt(data, "2026-12-20T07:59:59Z")).toBe("upcoming");
    expect(statusAt(data, "2026-12-20T08:00:00Z")).toBe("past");
  });

  it("uses the zone's standard offset the day before daylight saving starts", () => {
    const data = onlyRcq({ date: "2027-03-06", timezone: "America/Chicago" });
    expect(statusAt(data, "2027-03-07T05:59:59Z")).toBe("upcoming");
    expect(statusAt(data, "2027-03-07T06:00:00Z")).toBe("past");
  });

  it("uses CDT on the day daylight saving has started", () => {
    const data = onlyRcq({ date: "2027-03-14", timezone: "America/Chicago" });
    expect(statusAt(data, "2027-03-15T04:59:59Z")).toBe("upcoming");
    expect(statusAt(data, "2027-03-15T05:00:00Z")).toBe("past");
  });

  it("uses CDT for a summer date", () => {
    const data = onlyRcq({ date: "2027-07-17", timezone: "America/Chicago" });
    expect(statusAt(data, "2027-07-18T04:59:59Z")).toBe("upcoming");
    expect(statusAt(data, "2027-07-18T05:00:00Z")).toBe("past");
  });

  it("keeps an RCQ whose time is TBA upcoming through the end of its date in its venue's zone", () => {
    const data = onlyRcq({ date: "2026-12-19", time: { kind: "tba" } });
    expect(statusAt(data, "2026-12-20T05:59:59Z")).toBe("upcoming");
    expect(statusAt(data, "2026-12-20T06:00:00Z")).toBe("past");
    const west = onlyRcq({ date: "2026-12-19", time: { kind: "tba" }, timezone: "America/Denver" });
    expect(statusAt(west, "2026-12-20T06:59:59Z")).toBe("upcoming");
    expect(statusAt(west, "2026-12-20T07:00:00Z")).toBe("past");
  });

  it("orders a day's RCQs by start time, with those whose time is TBA after them", () => {
    const data: Schedule = {
      ...realSchedule,
      rcqs: [
        rcqAt("tba-19", "2026-12-19", { kind: "tba" }),
        rcqAt("late-19", "2026-12-19", { kind: "announced", start: "15:00" }),
        rcqAt("tba-20", "2026-12-20", { kind: "tba" }),
        // A date not final sorts as usual.
        {
          ...rcqAt("early-19", "2026-12-19", { kind: "announced", start: "09:00" }),
          tentative: true,
        },
        rcqAt("tba-18", "2026-12-18", { kind: "tba" }),
      ],
    };
    const page = lifecycle(data, new Date("2026-12-08T18:00:00Z"));
    expect(page.rcqs.status === "round" && ids(page.rcqs.upcoming)).toEqual([
      "tba-18",
      "early-19",
      "late-19",
      "tba-19",
      "tba-20",
    ]);
  });
});

describe("National events", () => {
  it("lists an RC through its last day and drops it the day after", () => {
    const lastDay = lifecycle(realSchedule, new Date("2027-01-25T05:59:59Z"));
    const dayAfter = lifecycle(realSchedule, new Date("2027-01-25T06:00:00Z"));
    expect(ids(lastDay.visibleRcs)).toEqual(["st-louis", "san-diego", "louisville", "richmond"]);
    expect(ids(dayAfter.visibleRcs)).toEqual(["san-diego", "louisville", "richmond"]);
  });

  it("shows the next Spotlight and advances once it is over", () => {
    const early = lifecycle(realSchedule, new Date("2026-12-08T18:00:00Z"));
    expect(early.nextSpotlight?.id).toBe("minneapolis");
    expect(ids(early.moreSpotlights)).toEqual([
      "seattle",
      "hartford",
      "washington",
      "dallas-fort-worth",
    ]);

    const lastDay = lifecycle(realSchedule, new Date("2027-01-11T05:59:59Z"));
    expect(lastDay.nextSpotlight?.id).toBe("minneapolis");
    const dayAfter = lifecycle(realSchedule, new Date("2027-01-11T06:00:00Z"));
    expect(dayAfter.nextSpotlight?.id).toBe("seattle");
    expect(ids(dayAfter.moreSpotlights)).toEqual(["hartford", "washington", "dallas-fort-worth"]);
  });

  it("has no next Spotlight and nothing more once all are over", () => {
    const page = lifecycle(realSchedule, new Date("2028-01-01T18:00:00Z"));
    expect(page.nextSpotlight).toBeUndefined();
    expect(page.moreSpotlights).toEqual([]);
    expect(page.visibleRcs).toEqual([]);
    expect(page.futureRcs).toEqual([]);
  });
});

describe("the sample fixture", () => {
  it("is imported only by tests and the e2e-only fixture route", () => {
    const root = "src";
    const importers = readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
      .filter((file) => readFileSync(join(root, file), "utf8").includes("sample-rcqs.fixture"));
    // The route is built only with E2E_FIXTURE=1 (see `pageExtensions` in next.config.ts).
    expect(importers.toSorted()).toEqual([
      join("app", "fixture", "page.fixture.tsx"),
      join("app", "fixture", "snapshot", "page.fixture.tsx"),
      join("app", "fixture", "unsettled", "page.fixture.tsx"),
    ]);
  });
});
