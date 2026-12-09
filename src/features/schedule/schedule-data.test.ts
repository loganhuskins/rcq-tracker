import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { realSchedule } from "./schedule-data";
import type { Rcq } from "./schedule-schema";

/** An RCQ's start time, or "TBA". */
const start = (rcq: Rcq): string => (rcq.time.kind === "announced" ? rcq.time.start : "TBA");

/** The first real RCQ at the named venue. */
const firstAt = (venue: string) => realSchedule.rcqs.find((rcq) => rcq.venue === venue);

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

  it("lists Hinton's 5oz Knights and the nineteen Round 3 RCQs", () => {
    const hinton = realSchedule.rcqs.find((rcq) => rcq.city === "Hinton");
    expect(hinton).toMatchObject({
      id: "5oz-knights-2026-12-13",
      state: "OK",
      address: "121 W. Main St., Hinton, OK 73047",
      premium: false,
      timezone: "America/Chicago",
      time: { kind: "announced", start: "13:00" },
    });
    expect(hinton?.fee).toBe(25);
    expect(hinton?.link).toBeUndefined();

    expect(
      realSchedule.rcqs.map((rcq) => [rcq.round, rcq.date, start(rcq), rcq.venue, rcq.format]),
    ).toEqual([
      ["round-3", "2026-12-12", "10:30", "2d6 Games", "Standard"],
      ["round-3", "2026-12-13", "13:00", "5oz Knights", "Standard"],
      ["round-3", "2026-12-13", "10:00", "Oinkers Island", "Limited"],
      ["round-3", "2026-12-19", "13:00", "The Mana Refuge", "Standard"],
      ["round-3", "2026-12-19", "12:00", "Nevermore Books", "Standard"],
      ["round-3", "2027-01-09", "12:00", "Game HQ", "Standard"],
      ["round-3", "2027-01-10", "13:00", "5oz Knights", "Standard"],
      ["round-3", "2027-01-16", "10:30", "2d6 Games", "Standard"],
      ["round-3", "2027-01-16", "13:00", "The Mana Refuge", "Standard"],
      ["round-3", "2027-01-16", "12:00", "Nevermore Books", "Standard"],
      ["round-3", "2027-01-17", "11:00", "Oinkers Island", "Standard"],
      ["round-3", "2027-01-30", "15:00", "Game HQ", "Limited"],
      ["round-3", "2027-01-31", "10:00", "Oinkers Island", "Limited"],
      ["round-3", "2027-02-07", "13:00", "5oz Knights", "Standard"],
      ["round-3", "2027-02-13", "10:30", "2d6 Games", "Standard"],
      ["round-3", "2027-02-20", "12:00", "The Mana Refuge", "Limited"],
      ["round-3", "2027-02-20", "12:00", "Nevermore Books", "Standard"],
      ["round-3", "2027-02-21", "12:00", "Game HQ", "Standard"],
      ["round-3", "2027-03-06", "TBA", "Mithril Adventures", "Standard"],
    ]);
    expect(
      realSchedule.rcqs.map((rcq) => [rcq.id, rcq.fee, rcq.premium, rcq.timezone, rcq.link]),
    ).toEqual([
      ["2d6-games-2026-12-12", 28, false, "America/Chicago", undefined],
      ["5oz-knights-2026-12-13", 25, false, "America/Chicago", undefined],
      ["oinkers-island-2026-12-13", 60, true, "America/Chicago", undefined],
      ["mana-refuge-2026-12-19", 25, false, "America/Chicago", undefined],
      ["nevermore-books-2026-12-19", 15, false, "America/Chicago", undefined],
      [
        "game-hq-2027-01-09",
        25,
        false,
        "America/Chicago",
        "https://melee.gg/Tournament/View/517789",
      ],
      ["5oz-knights-2027-01-10", 25, false, "America/Chicago", undefined],
      ["2d6-games-2027-01-16", undefined, false, "America/Chicago", undefined],
      ["mana-refuge-2027-01-16", 25, false, "America/Chicago", undefined],
      ["nevermore-books-2027-01-16", 15, false, "America/Chicago", undefined],
      ["oinkers-island-2027-01-17", undefined, true, "America/Chicago", undefined],
      [
        "game-hq-2027-01-30",
        50,
        false,
        "America/Chicago",
        "https://melee.gg/Tournament/View/517823",
      ],
      ["oinkers-island-2027-01-31", 60, true, "America/Chicago", undefined],
      ["5oz-knights-2027-02-07", 25, false, "America/Chicago", undefined],
      ["2d6-games-2027-02-13", undefined, false, "America/Chicago", undefined],
      ["mana-refuge-2027-02-20", 50, false, "America/Chicago", undefined],
      ["nevermore-books-2027-02-20", 15, false, "America/Chicago", undefined],
      [
        "game-hq-2027-02-21",
        25,
        false,
        "America/Chicago",
        "https://melee.gg/Tournament/View/517834",
      ],
      ["mithril-adventures-2027-03-06", undefined, false, "America/Chicago", undefined],
    ]);
  });

  it("marks only Game HQ's 2027-02-21 RCQ as a date not final", () => {
    expect(realSchedule.rcqs.filter((rcq) => rcq.tentative === true).map((rcq) => rcq.id)).toEqual([
      "game-hq-2027-02-21",
    ]);
  });

  it("lists Game HQ and Mithril Adventures at the owner's addresses", () => {
    expect(firstAt("Game HQ")).toMatchObject({
      city: "Oklahoma City",
      state: "OK",
      address: "9118 S Western Ave, Suite B, Oklahoma City, OK 73139",
    });
    expect(firstAt("Mithril Adventures")).toMatchObject({
      city: "Okmulgee",
      state: "OK",
      address: "215 W 7th St, Okmulgee, OK 74447",
      premium: false,
    });
  });

  it("marks DZ Comics and Oinkers Island, and only them, as Premium stores", () => {
    const premium = new Set(realSchedule.rcqs.filter((rcq) => rcq.premium).map((rcq) => rcq.venue));
    // DZ Comics has no RCQ listed yet, so its flag is read from the data file.
    expect(premium).toEqual(new Set(["Oinkers Island"]));
    const source = readFileSync(new URL("./schedule-data.ts", import.meta.url), "utf8");
    const flagged = [...source.matchAll(/id: "([a-z0-9-]+)",[^}]*?premium: true/g)].map(
      (match) => match[1],
    );
    expect(flagged).toEqual(["dz-comics", "oinkers-island"]);
  });

  it("states each venue's address once", () => {
    const source = readFileSync(new URL("./schedule-data.ts", import.meta.url), "utf8");
    expect(source.split("1421 NW Great Plains Blvd").length - 1).toBe(1);
    expect(source.split("121 W. Main St.").length - 1).toBe(1);
  });
});
