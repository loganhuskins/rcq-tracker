import { cn } from "@/lib/utils";
import {
  edgePadding,
  isRowSelected,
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

/**
 * Upcoming RCQs as stacked cards, below 768px. The card's one control (the venue button, or the
 * leading checkbox while selecting) stretches over it, so a click anywhere on the card is a click
 * on that real control.
 */
export function RcqCards({ rcqs, behaviour }: { rcqs: readonly Rcq[]; behaviour: RowBehaviour }) {
  return (
    <ul className="divide-border/15 divide-y md:hidden">
      {rcqs.map((rcq) => (
        <li
          key={rcq.id}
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
      ))}
    </ul>
  );
}
