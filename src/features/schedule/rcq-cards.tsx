import { cn } from "@/lib/utils";
import { isShown } from "./disclosure";
import {
  edgePadding,
  isRowSelected,
  LaterTrigger,
  type LaterRcqs,
  RcqDate,
  RcqLeading,
  RcqPlace,
  RcqTime,
  RcqTrailing,
  RcqVenue,
  type RowBehaviour,
} from "./rcq-parts";
import { DateNotFinalBadge, FormatBadge, TwoInvitesBadge } from "./schedule-badges";
import type { Rcq } from "./schedule-schema";

/** The id of the list of later RCQs. */
const LATER_LIST_ID = "later-rcqs-cards";

const LIST = "divide-border/15 divide-y";

/**
 * Upcoming RCQs as stacked cards, below 768px, with the later RCQs in a second list after their
 * trigger. The card's one control (the venue button, or the leading checkbox while selecting)
 * stretches over it, so a click anywhere on the card is a click on that real control.
 */
export function RcqCards({
  rcqs,
  later,
  behaviour,
}: {
  rcqs: readonly Rcq[];
  later: LaterRcqs;
  behaviour: RowBehaviour;
}) {
  return (
    <div className="md:hidden">
      <ul className={LIST}>
        {rcqs.map((rcq) => (
          <RcqCard key={rcq.id} rcq={rcq} behaviour={behaviour} />
        ))}
      </ul>
      {later.rcqs.length === 0 ? null : (
        <>
          <div className="border-border/15 border-t">
            <LaterTrigger later={later} controls={LATER_LIST_ID} className="px-5" />
          </div>
          <ul
            id={LATER_LIST_ID}
            hidden={!isShown(later.state)}
            className={cn(LIST, "border-border/15 border-t")}
          >
            {later.rcqs.map((rcq) => (
              <RcqCard key={rcq.id} rcq={rcq} behaviour={behaviour} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function RcqCard({ rcq, behaviour }: { rcq: Rcq; behaviour: RowBehaviour }) {
  return (
    <li
      data-testid="rcq-row"
      className={cn(
        "hover:bg-muted relative flex cursor-pointer items-center gap-2 py-3",
        edgePadding(behaviour.status === "selecting"),
        isRowSelected(rcq, behaviour) && "bg-selected hover:bg-selected-hover",
      )}
    >
      <RcqLeading rcq={rcq} behaviour={behaviour} stretched />
      <div className="min-w-0 flex-1">
        <div className="font-mono text-xs font-bold">
          <RcqDate rcq={rcq} /> · <RcqTime rcq={rcq} />
        </div>
        <RcqVenue rcq={rcq} behaviour={behaviour} stretched />
        <RcqPlace rcq={rcq} />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <FormatBadge format={rcq.format} />
          {rcq.invites === 2 ? <TwoInvitesBadge /> : null}
          {rcq.tentative === true ? <DateNotFinalBadge /> : null}
        </div>
      </div>
      <RcqTrailing behaviour={behaviour} />
    </li>
  );
}
