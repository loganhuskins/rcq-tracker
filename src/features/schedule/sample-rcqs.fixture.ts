import { realSchedule } from "./schedule-data";
import type { Rcq, Schedule } from "./schedule-schema";

/** Test fixture only: sample RCQs for tests. Production code must not import this file. */
function sample(
  id: string,
  date: string,
  venue: string,
  city: string,
  format: Rcq["format"],
  premium: boolean,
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
    premium,
  };
}

/**
 * Three early in Round 3 (past by mid-January) and four later (upcoming), listed out of order; at
 * Premium stores and not, and in every format.
 */
const sampleRcqs: readonly Rcq[] = [
  sample("sample-later-3", "2027-03-06", "Card Kingdom OKC", "Oklahoma City", "Limited", false),
  sample("sample-early-1", "2026-12-12", "Tulsa Games", "Tulsa", "Standard", false),
  // The one sample with a fee in cents and an event link, for the details.
  {
    ...sample("sample-later-1", "2027-02-13", "Norman Cards", "Norman", "Pioneer", true),
    fee: 25.5,
    link: "https://example.com/norman-cards-rcq",
  },
  sample("sample-early-3", "2027-01-09", "Edmond Dice", "Edmond", "Modern", false),
  sample("sample-later-2", "2027-02-27", "Moore Hobby", "Moore", "Standard", false),
  sample("sample-early-2", "2026-12-19", "Stillwater Gaming", "Stillwater", "Limited", true),
  // A long venue name, so tests see the table and cards wrap it instead of overflowing.
  sample(
    "sample-later-4",
    "2027-03-07",
    "Hidden Dragon Games & Collectibles of Oklahoma City",
    "Oklahoma City",
    "Team Limited",
    true,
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
    premium: false,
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
 * The snapshot's three RCQs and two that are not settled: one whose start time is not announced
 * (Time TBA), on the same day as a timed one, and one whose date is not final (Date not final).
 * The Time TBA one has a twin the next day at the longest time, "12:00 PM CST", to measure against.
 */
export const unsettledSchedule: Schedule = {
  ...snapshotSchedule,
  rcqs: [
    ...snapshotSchedule.rcqs,
    {
      ...sample("sample-time-tba", "2026-12-19", "Tulsa Games", "Tulsa", "Limited", false),
      time: { kind: "tba" },
    },
    {
      ...sample("sample-noon", "2026-12-20", "Edmond Dice", "Edmond", "Limited", false),
      time: { kind: "announced", start: "12:00" },
    },
    {
      ...sample("sample-date-not-final", "2027-01-09", "Moore Hobby", "Moore", "Standard", false),
      time: { kind: "announced", start: "12:00" },
      tentative: true,
    },
  ],
};
