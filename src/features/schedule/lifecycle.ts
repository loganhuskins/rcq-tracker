import { defaultTimeZone, localDateOf } from "./local-time";
import type { NationalEvent, Rcq, Round, Schedule } from "./schedule-schema";

/** What the page shows for RCQs: a Displayed round with its RCQs, or no Round left. */
export type RcqSchedule =
  | {
      readonly status: "round";
      readonly round: Round;
      /** The Displayed round's RCQs whose local day has not ended, in date order. */
      readonly upcoming: readonly Rcq[];
      /** The Displayed round's Past events, in date order. */
      readonly past: readonly Rcq[];
    }
  | { readonly status: "no-round" };

type SchedulePage = {
  readonly rcqs: RcqSchedule;
  /**
   * RCs that are always visible, in date order: every upcoming RC that starts on or before the last
   * Relevant RC (earlier RCs not yet held, RCs no Round feeds, and the Relevant RCs). With no
   * Round left, or no upcoming Relevant RC, only the next upcoming RC.
   */
  readonly visibleRcs: readonly NationalEvent[];
  /** The upcoming Relevant RCs; empty with no Round left. */
  readonly relevantRcs: readonly NationalEvent[];
  /** Every upcoming RC that is not visible, in date order, under "Future seasons". */
  readonly futureRcs: readonly NationalEvent[];
  readonly nextSpotlight: NationalEvent | undefined;
  readonly moreSpotlights: readonly NationalEvent[];
};

function byFirstDay(first: NationalEvent, second: NationalEvent): number {
  return first.firstDay.localeCompare(second.firstDay);
}

/** A key that sorts by date, then start time; a time still TBA sorts after every clock time. */
function startKey(rcq: Rcq): string {
  return `${rcq.date}T${rcq.time.kind === "announced" ? rcq.time.start : "TBA"}`;
}

function byStart(first: Rcq, second: Rcq): number {
  return startKey(first).localeCompare(startKey(second));
}

/** National events and Rounds are dated in the default zone; they last through their last day. */
function upcomingNationalEvents(events: readonly NationalEvent[], today: string): NationalEvent[] {
  return events.filter((event) => event.lastDay >= today).toSorted(byFirstDay);
}

function splitRcqs(rcqs: readonly Rcq[], round: Round, now: Date): RcqSchedule {
  const own = rcqs.filter((rcq) => rcq.round === round.id).toSorted(byStart);
  const isUpcoming = (rcq: Rcq): boolean => localDateOf(now, rcq.timezone) <= rcq.date;
  return {
    status: "round",
    round,
    upcoming: own.filter(isUpcoming),
    past: own.filter((rcq) => !isUpcoming(rcq)),
  };
}

function splitRcs(
  upcoming: readonly NationalEvent[],
  displayed: Round | undefined,
): Pick<SchedulePage, "visibleRcs" | "relevantRcs" | "futureRcs"> {
  const relevantRcs =
    displayed === undefined ? [] : upcoming.filter((event) => displayed.feeds.includes(event.id));
  const lastRelevant = relevantRcs.at(-1);
  if (lastRelevant === undefined) {
    return { visibleRcs: upcoming.slice(0, 1), relevantRcs, futureRcs: upcoming.slice(1) };
  }
  const isVisible = (event: NationalEvent): boolean => event.firstDay <= lastRelevant.firstDay;
  return {
    visibleRcs: upcoming.filter(isVisible),
    relevantRcs,
    futureRcs: upcoming.filter((event) => !isVisible(event)),
  };
}

/** Everything the page shows, as a pure function of the data and an instant. */
export function lifecycle(data: Schedule, now: Date): SchedulePage {
  const today = localDateOf(now, defaultTimeZone);
  const displayed = data.rounds
    .filter((round) => round.endDate >= today)
    .toSorted((first, second) => first.endDate.localeCompare(second.endDate))[0];
  const spotlights = upcomingNationalEvents(data.spotlights, today);
  return {
    rcqs: displayed === undefined ? { status: "no-round" } : splitRcqs(data.rcqs, displayed, now),
    ...splitRcs(upcomingNationalEvents(data.rcs, today), displayed),
    nextSpotlight: spotlights[0],
    moreSpotlights: spotlights.slice(1),
  };
}
