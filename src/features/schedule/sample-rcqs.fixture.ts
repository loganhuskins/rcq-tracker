import { realSchedule } from "./schedule-data";
import type { Rcq, Schedule } from "./schedule-schema";

/** Test fixture only: sample RCQs for tests. Production code must not import this file. */
function sample(
  id: string,
  date: string,
  venue: string,
  city: string,
  format: Rcq["format"],
  invites: Rcq["invites"],
): Rcq {
  return {
    id,
    round: "round-3",
    date,
    time: { kind: "announced", start: "10:00" },
    timezone: "America/Chicago",
    venue,
    city,
    state: "OK",
    address: `1 Main St, ${city}, OK`,
    format,
    invites,
  };
}

/**
 * Three early in Round 3 (past by mid-January) and four later (upcoming), listed out of order;
 * awarding two Invites and one, and in every format.
 */
const sampleRcqs: readonly Rcq[] = [
  sample("sample-later-3", "2027-03-06", "Card Kingdom OKC", "Oklahoma City", "Limited", 1),
  sample("sample-early-1", "2026-12-12", "Tulsa Games", "Tulsa", "Standard", 1),
  // The one sample with a fee in cents and an event link, for the details.
  {
    ...sample("sample-later-1", "2027-02-13", "Norman Cards", "Norman", "Pioneer", 2),
    fee: 25.5,
    link: "https://example.com/norman-cards-rcq",
  },
  sample("sample-early-3", "2027-01-09", "Edmond Dice", "Edmond", "Modern", 1),
  sample("sample-later-2", "2027-02-27", "Moore Hobby", "Moore", "Standard", 1),
  sample("sample-early-2", "2026-12-19", "Stillwater Gaming", "Stillwater", "Limited", 2),
  // A long venue name, so tests see the table and cards wrap it instead of overflowing.
  sample(
    "sample-later-4",
    "2027-03-07",
    "Hidden Dragon Games & Collectibles of Oklahoma City",
    "Oklahoma City",
    "Team Limited",
    2,
  ),
];

/** The real RCs, with Pittsburgh's information link left out so tests see an RC without one. */
const sampleRcs = realSchedule.rcs.map((event) =>
  event.id === "pittsburgh"
    ? {
        id: event.id,
        title: event.title,
        ...(event.venue === undefined ? {} : { venue: event.venue }),
        firstDay: event.firstDay,
        lastDay: event.lastDay,
      }
    : event,
);

export const sampleSchedule: Schedule = { ...realSchedule, rcs: sampleRcs, rcqs: sampleRcqs };

function listed(
  id: string,
  date: string,
  venue: string,
  city: string,
  address: string,
  fee?: number,
): Rcq {
  return {
    id,
    round: "round-3",
    date,
    time: { kind: "announced", start: "13:00" },
    timezone: "America/Chicago",
    venue,
    city,
    state: "OK",
    address,
    format: "Standard",
    ...(fee === undefined ? {} : { fee }),
    invites: 1,
  };
}

const refuge = "1421 NW Great Plains Blvd, Lawton, OK 73505";

/**
 * Three fixed RCQs (the first three the site listed) with the real Rounds and national events:
 * what the page tests read, so adding real RCQs changes no test of the page.
 */
export const snapshotSchedule: Schedule = {
  ...realSchedule,
  rcqs: [
    listed(
      "5oz-knights-2026-12-13",
      "2026-12-13",
      "5oz Knights",
      "Hinton",
      "121 W. Main St., Hinton, OK 73047",
    ),
    listed("mana-refuge-2026-12-19", "2026-12-19", "The Mana Refuge", "Lawton", refuge, 25),
    listed("mana-refuge-2027-01-16", "2027-01-16", "The Mana Refuge", "Lawton", refuge, 25),
  ],
};

/**
 * Twelve RCQs, more than the list shows before "Later RCQs": the snapshot's three and nine more,
 * the last on 2027-03-06. With them an RC that no Round feeds, dated among the visible RCs.
 */
export const longSchedule: Schedule = {
  ...snapshotSchedule,
  rcs: [
    ...snapshotSchedule.rcs,
    { id: "sample-unfed", title: "Unfed City, OK", firstDay: "2027-03-13", lastDay: "2027-03-14" },
  ],
  rcqs: [
    ...snapshotSchedule.rcqs,
    sample("long-1", "2026-12-20", "Tulsa Games", "Tulsa", "Standard", 1),
    sample("long-2", "2027-01-09", "Edmond Dice", "Edmond", "Modern", 1),
    sample("long-3", "2027-01-23", "Norman Cards", "Norman", "Pioneer", 1),
    sample("long-4", "2027-01-30", "Moore Hobby", "Moore", "Limited", 1),
    sample("long-5", "2027-02-06", "Stillwater Gaming", "Stillwater", "Standard", 1),
    sample("long-6", "2027-02-13", "Card Kingdom OKC", "Oklahoma City", "Modern", 1),
    sample("long-7", "2027-02-20", "Tulsa Games", "Tulsa", "Pioneer", 1),
    sample("long-8", "2027-02-27", "Edmond Dice", "Edmond", "Limited", 1),
    sample("long-9", "2027-03-06", "Moore Hobby", "Moore", "Standard", 1),
  ],
};

/**
 * The snapshot's three RCQs and two that are not settled: one whose start time is not announced
 * (Time TBA), on the same day as a timed one, and one whose date is not final (Date not final).
 * The Time TBA one has a twin the next day at the longest time, "12:00 PM CST", to measure against.
 */
export const unsettledSchedule: Schedule = {
  ...snapshotSchedule,
  rcqs: [
    ...snapshotSchedule.rcqs,
    {
      ...sample("sample-time-tba", "2026-12-19", "Tulsa Games", "Tulsa", "Limited", 1),
      time: { kind: "tba" },
    },
    {
      ...sample("sample-noon", "2026-12-20", "Edmond Dice", "Edmond", "Limited", 1),
      time: { kind: "announced", start: "12:00" },
    },
    {
      ...sample("sample-date-not-final", "2027-01-09", "Moore Hobby", "Moore", "Standard", 1),
      time: { kind: "announced", start: "12:00" },
      tentative: true,
    },
  ],
};
