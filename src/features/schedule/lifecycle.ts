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

/** Visible RCs under one heading: those a Round feeds, or those no Round feeds. */
export type RcGroup =
  | {
      readonly kind: "round";
      readonly round: Round;
      /** The Round is the Displayed round, so these are the Relevant RCs. */
      readonly displayed: boolean;
      readonly rcs: readonly NationalEvent[];
    }
  | { readonly kind: "unfed"; readonly rcs: readonly NationalEvent[] };

/** The visible RCs grouped by the Round that feeds them, or as one list with no Round left. */
export type RcGrouping =
  | { readonly status: "grouped"; readonly groups: readonly RcGroup[] }
  | { readonly status: "flat" };

type SchedulePage = {
  readonly rcqs: RcqSchedule;
  /**
   * RCs that are always visible, in date order: every upcoming RC that starts on or before the last
   * Relevant RC (earlier RCs not yet held, RCs no Round feeds, and the Relevant RCs). With no
   * Round left, or no upcoming Relevant RC, only the next upcoming RC.
   */
  readonly visibleRcs: readonly NationalEvent[];
  /** The visible RCs grouped by Round; flat with no Round left. */
  readonly rcGroups: RcGrouping;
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

/**
 * Each visible RC under the Round that feeds it, the groups in the order of their first RC; the
 * RCs no Round feeds come last, whatever their dates.
 */
function groupRcs(
  visible: readonly NationalEvent[],
  rounds: readonly Round[],
  displayed: Round | undefined,
): RcGrouping {
  if (displayed === undefined) return { status: "flat" };
  // A Map keeps the order its keys were first set in: the order of each Round's first RC.
  const fed = new Map<Round, NationalEvent[]>();
  const unfed: NationalEvent[] = [];
  for (const event of visible) {
    const round = rounds.find((candidate) => candidate.feeds.includes(event.id));
    if (round === undefined) unfed.push(event);
    else fed.set(round, [...(fed.get(round) ?? []), event]);
  }
  const groups: RcGroup[] = [...fed].map(([round, rcs]) => ({
    kind: "round",
    round,
    displayed: round.id === displayed.id,
    rcs,
  }));
  if (unfed.length > 0) groups.push({ kind: "unfed", rcs: unfed });
  return { status: "grouped", groups };
}

/** How many upcoming RCQs show before the rest go behind "Later RCQs". */
const FIRST_RCQS = 8;

/** The first 8 upcoming RCQs, always shown, and the later ones, shown on request. */
export function splitUpcoming(upcoming: readonly Rcq[]): {
  readonly first: readonly Rcq[];
  readonly later: readonly Rcq[];
} {
  return { first: upcoming.slice(0, FIRST_RCQS), later: upcoming.slice(FIRST_RCQS) };
}

/** Everything the page shows, as a pure function of the data and an instant. */
export function lifecycle(data: Schedule, now: Date): SchedulePage {
  const today = localDateOf(now, defaultTimeZone);
  const displayed = data.rounds
    .filter((round) => round.endDate >= today)
    .toSorted((first, second) => first.endDate.localeCompare(second.endDate))[0];
  const spotlights = upcomingNationalEvents(data.spotlights, today);
  const rcs = splitRcs(upcomingNationalEvents(data.rcs, today), displayed);
  return {
    rcqs: displayed === undefined ? { status: "no-round" } : splitRcqs(data.rcqs, displayed, now),
    ...rcs,
    rcGroups: groupRcs(rcs.visibleRcs, data.rounds, displayed),
    nextSpotlight: spotlights[0],
    moreSpotlights: spotlights.slice(1),
  };
}
