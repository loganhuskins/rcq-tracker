import { localDateOf } from "./local-time";
import {
  defaultTimeZone,
  type NationalEvent,
  type Rcq,
  type Round,
  type ScheduleData,
} from "./schedule-schema";

/** What the page shows for RCQs: a Displayed round with its RCQs, or no Round left. */
type RcqSchedule =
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
   * RCs that are always visible: earlier RCs not yet held (fed by a Round that has ended) in date
   * order, then the Relevant RCs. With no Round left, only the next upcoming RC.
   */
  readonly visibleRcs: readonly NationalEvent[];
  /** The visible RCs that are Relevant RCs; empty with no Round left. */
  readonly relevantRcs: readonly NationalEvent[];
  /** Upcoming RCs after the Relevant ones, under "Future seasons". */
  readonly futureRcs: readonly NationalEvent[];
  readonly nextSpotlight: NationalEvent | undefined;
  readonly moreSpotlights: readonly NationalEvent[];
};

function byFirstDay(first: NationalEvent, second: NationalEvent): number {
  return first.firstDay.localeCompare(second.firstDay);
}

function byStart(first: Rcq, second: Rcq): number {
  return `${first.date}T${first.startTime}`.localeCompare(`${second.date}T${second.startTime}`);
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
  rounds: readonly Round[],
  displayed: Round | undefined,
): Pick<SchedulePage, "visibleRcs" | "relevantRcs" | "futureRcs"> {
  if (displayed === undefined) {
    return { visibleRcs: upcoming.slice(0, 1), relevantRcs: [], futureRcs: upcoming.slice(1) };
  }
  const endedRoundFeeds = new Set(
    rounds.filter((round) => round.endDate < displayed.endDate).flatMap((round) => round.feeds),
  );
  const relevantRcs = upcoming.filter((event) => displayed.feeds.includes(event.id));
  const earlierRcs = upcoming.filter((event) => endedRoundFeeds.has(event.id));
  const shown = new Set([...relevantRcs, ...earlierRcs]);
  return {
    visibleRcs: [...earlierRcs, ...relevantRcs],
    relevantRcs,
    futureRcs: upcoming.filter((event) => !shown.has(event)),
  };
}

/** Everything the page shows, as a pure function of the data and an instant. */
export function lifecycle(data: ScheduleData, now: Date): SchedulePage {
  const today = localDateOf(now, defaultTimeZone);
  const displayed = data.rounds
    .filter((round) => round.endDate >= today)
    .toSorted((first, second) => first.endDate.localeCompare(second.endDate))[0];
  const spotlights = upcomingNationalEvents(data.spotlights, today);
  return {
    rcqs: displayed === undefined ? { status: "no-round" } : splitRcqs(data.rcqs, displayed, now),
    ...splitRcs(upcomingNationalEvents(data.rcs, today), data.rounds, displayed),
    nextSpotlight: spotlights[0],
    moreSpotlights: spotlights.slice(1),
  };
}
