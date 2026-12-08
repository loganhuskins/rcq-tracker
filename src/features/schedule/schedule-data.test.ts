import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { realSchedule } from "./schedule-data";

describe("the schedule data", () => {
  it("lists the two verified Rounds and the RCs each feeds", () => {
    expect(
      realSchedule.rounds.map((round) => [
        round.label,
        round.startDate,
        round.endDate,
        round.feeds,
      ]),
    ).toEqual([
      ["2026–27 · Round 2", "2026-08-15", "2026-11-29", ["st-louis", "san-diego"]],
      ["2026–27 · Round 3", "2026-12-12", "2027-03-07", ["louisville", "richmond"]],
    ]);
  });

  it("lists the eight RCs in date order with their verified dates", () => {
    expect(realSchedule.rcs.map((rc) => [rc.title, rc.firstDay, rc.lastDay, rc.format])).toEqual([
      ["St. Louis, MO", "2027-01-22", "2027-01-24", "Standard"],
      ["San Diego, CA", "2027-02-05", "2027-02-07", "Standard"],
      ["Louisville, KY", "2027-04-16", "2027-04-18", "Pioneer"],
      ["Richmond, VA", "2027-05-21", "2027-05-23", "Pioneer"],
      ["Atlanta, GA", "2027-09-10", "2027-09-12", "Modern"],
      ["Milwaukee, WI", "2027-10-01", "2027-10-03", "Modern"],
      ["Pittsburgh, PA", "2027-11-19", "2027-11-21", undefined],
      ["Portland, OR", "2027-12-17", "2027-12-19", undefined],
    ]);
  });

  it("lists the five Spotlights, with no name for Washington", () => {
    expect(
      realSchedule.spotlights.map((event) => [
        event.title,
        event.subtitle,
        event.firstDay,
        event.format,
      ]),
    ).toEqual([
      ["Minneapolis, MN", "Magic Spotlight: Star Trek", "2027-01-09", "Limited"],
      ["Seattle, WA", "Magic Spotlight: Marvel Darkhold Destiny", "2027-04-24", "Modern"],
      ["Hartford, CT", "Magic Spotlight: Kamigawa Titanbreach", "2027-06-12", "Limited"],
      ["Washington, DC", undefined, "2027-08-14", "Team Limited"],
      ["Dallas–Fort Worth, TX", "Magic Spotlight: Zhalfir", "2027-10-23", "Pioneer"],
    ]);
  });

  it("lists Hinton's 5oz Knights with no fee, and the owner's two Lawton RCQs, all in Round 3", () => {
    const hinton = realSchedule.rcqs.find((rcq) => rcq.city === "Hinton");
    expect(hinton).toMatchObject({
      id: "5oz-knights-2026-12-13",
      state: "OK",
      address: "121 W. Main St., Hinton, OK 73047",
      invites: 1,
      timezone: "America/Chicago",
    });
    expect(hinton?.fee).toBeUndefined();
    expect(hinton?.endTime).toBeUndefined();
    expect(hinton?.link).toBeUndefined();

    expect(
      realSchedule.rcqs.map((rcq) => [rcq.round, rcq.date, rcq.startTime, rcq.venue, rcq.format]),
    ).toEqual([
      ["round-3", "2026-12-13", "13:00", "5oz Knights", "Standard"],
      ["round-3", "2026-12-19", "13:00", "The Mana Refuge", "Standard"],
      ["round-3", "2027-01-16", "13:00", "The Mana Refuge", "Standard"],
    ]);
    for (const rcq of realSchedule.rcqs.filter((entry) => entry.city === "Lawton")) {
      expect(rcq).toMatchObject({
        city: "Lawton",
        state: "OK",
        address: "1421 NW Great Plains Blvd, Lawton, OK 73505",
        fee: 25,
        invites: 1,
        timezone: "America/Chicago",
      });
      expect(rcq.endTime).toBeUndefined();
      expect(rcq.link).toBeUndefined();
    }
  });

  it("states each venue's address once", () => {
    const source = readFileSync(new URL("./schedule-data.ts", import.meta.url), "utf8");
    expect(source.split("1421 NW Great Plains Blvd").length - 1).toBe(1);
    expect(source.split("121 W. Main St.").length - 1).toBe(1);
  });
});
