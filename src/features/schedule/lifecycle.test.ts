import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lifecycle } from "./lifecycle";
import { sampleSchedule } from "./sample-rcqs.fixture";
import { schedule } from "./schedule-data";
import type { Rcq, ScheduleData } from "./schedule-schema";

const ids = (events: readonly { id: string }[]): string[] => events.map((event) => event.id);

function onlyRcq(overrides: Partial<Rcq>): ScheduleData {
  const base = sampleSchedule.rcqs[0];
  if (base === undefined) throw new Error("fixture is empty");
  return { ...schedule, rcqs: [{ ...base, ...overrides }] };
}

function statusAt(data: ScheduleData, instant: string): "upcoming" | "past" {
  const page = lifecycle(data, new Date(instant));
  if (page.rcqs.status !== "round") throw new Error("expected a Displayed round");
  return page.rcqs.upcoming.length === 1 ? "upcoming" : "past";
}

describe("Displayed round", () => {
  it("is Round 3 on 2026-12-08, with the RCs sorted into earlier, Relevant and future", () => {
    const page = lifecycle(schedule, new Date("2026-12-08T18:00:00Z"));
    expect(page.rcqs.status).toBe("round");
    if (page.rcqs.status === "round") expect(page.rcqs.round.id).toBe("round-3");
    expect(ids(page.visibleRcs)).toEqual(["st-louis", "san-diego", "louisville", "richmond"]);
    expect(ids(page.relevantRcs)).toEqual(["louisville", "richmond"]);
    expect(ids(page.futureRcs)).toEqual(["atlanta", "milwaukee", "pittsburgh", "portland"]);
  });

  it("is still Round 2 until its end date has passed, then Round 3 the day after", () => {
    const lastDay = lifecycle(schedule, new Date("2026-11-30T05:59:59Z"));
    const dayAfter = lifecycle(schedule, new Date("2026-11-30T06:00:00Z"));
    expect(lastDay.rcqs.status === "round" && lastDay.rcqs.round.id).toBe("round-2");
    expect(dayAfter.rcqs.status === "round" && dayAfter.rcqs.round.id).toBe("round-3");
  });

  it("shows only the Displayed round's RCQs", () => {
    const lastDay = lifecycle(sampleSchedule, new Date("2026-11-30T05:59:59Z"));
    expect(lastDay.rcqs.status === "round" && lastDay.rcqs.upcoming).toEqual([]);
  });

  it("drops the earlier RCs once they are held, leaving the Relevant RCs and later ones", () => {
    const page = lifecycle(schedule, new Date("2027-02-08T18:00:00Z"));
    expect(ids(page.visibleRcs)).toEqual(["louisville", "richmond"]);
    expect(ids(page.futureRcs)).toHaveLength(4);
  });

  it("reports no Round left after the last Round ends, with the next upcoming RC visible", () => {
    const page = lifecycle(schedule, new Date("2027-03-08T06:00:00Z"));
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
      ]);
      expect(ids(page.rcqs.past)).toEqual(["sample-early-1", "sample-early-2", "sample-early-3"]);
    }
  });

  it("includes the real RCQs, upcoming on 2026-12-08", () => {
    const page = lifecycle(schedule, new Date("2026-12-08T18:00:00Z"));
    expect(page.rcqs.status === "round" && ids(page.rcqs.upcoming)).toEqual([
      "5oz-knights-2026-12-13",
      "mana-refuge-2026-12-19",
      "mana-refuge-2027-01-16",
    ]);
  });

  it("gives an empty list for an explicitly empty data set", () => {
    const empty: ScheduleData = { ...schedule, rcqs: [] };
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

  it("uses the zone's daylight-saving offset", () => {
    const data = onlyRcq({ date: "2027-03-06", timezone: "America/Chicago" });
    expect(statusAt(data, "2027-03-07T05:59:59Z")).toBe("upcoming");
    expect(statusAt(data, "2027-03-07T06:00:00Z")).toBe("past");
  });
});

describe("National events", () => {
  it("lists an RC through its last day and drops it the day after", () => {
    const lastDay = lifecycle(schedule, new Date("2027-01-25T05:59:59Z"));
    const dayAfter = lifecycle(schedule, new Date("2027-01-25T06:00:00Z"));
    expect(ids(lastDay.visibleRcs)).toEqual(["st-louis", "san-diego", "louisville", "richmond"]);
    expect(ids(dayAfter.visibleRcs)).toEqual(["san-diego", "louisville", "richmond"]);
  });

  it("shows the next Spotlight and advances once it is over", () => {
    const early = lifecycle(schedule, new Date("2026-12-08T18:00:00Z"));
    expect(early.nextSpotlight?.id).toBe("minneapolis");
    expect(ids(early.moreSpotlights)).toEqual([
      "seattle",
      "hartford",
      "washington",
      "dallas-fort-worth",
    ]);

    const lastDay = lifecycle(schedule, new Date("2027-01-11T05:59:59Z"));
    expect(lastDay.nextSpotlight?.id).toBe("minneapolis");
    const dayAfter = lifecycle(schedule, new Date("2027-01-11T06:00:00Z"));
    expect(dayAfter.nextSpotlight?.id).toBe("seattle");
    expect(ids(dayAfter.moreSpotlights)).toEqual(["hartford", "washington", "dallas-fort-worth"]);
  });

  it("has no next Spotlight and nothing more once all are over", () => {
    const page = lifecycle(schedule, new Date("2028-01-01T18:00:00Z"));
    expect(page.nextSpotlight).toBeUndefined();
    expect(page.moreSpotlights).toEqual([]);
    expect(page.visibleRcs).toEqual([]);
    expect(page.futureRcs).toEqual([]);
  });
});

describe("the sample fixture", () => {
  it("is imported by no production module", () => {
    const root = "src";
    const offenders = readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file) && !/\.(test|fixture)\.tsx?$/.test(file))
      .filter((file) => readFileSync(join(root, file), "utf8").includes("sample-rcqs.fixture"));
    expect(offenders).toEqual([]);
  });
});
