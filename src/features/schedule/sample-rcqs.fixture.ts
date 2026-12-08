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
    startTime: "10:00",
    timezone: "America/Chicago",
    venue,
    city,
    state: "OK",
    address: `1 Main St, ${city}, OK`,
    format,
    invites,
  };
}

/** Three early in Round 3 (past by mid-January) and three later (upcoming), listed out of order. */
const sampleRcqs: readonly Rcq[] = [
  sample("sample-later-3", "2027-03-06", "Card Kingdom OKC", "Oklahoma City", "Limited", 1),
  sample("sample-early-1", "2026-12-12", "Tulsa Games", "Tulsa", "Standard", 1),
  sample("sample-later-1", "2027-02-13", "Norman Cards", "Norman", "Pioneer", 2),
  sample("sample-early-3", "2027-01-09", "Edmond Dice", "Edmond", "Modern", 1),
  sample("sample-later-2", "2027-02-27", "Moore Hobby", "Moore", "Standard", 1),
  sample("sample-early-2", "2026-12-19", "Stillwater Gaming", "Stillwater", "Limited", 2),
];

export const sampleSchedule: Schedule = { ...realSchedule, rcqs: sampleRcqs };
