import {
  RcqDate,
  RcqPlace,
  RcqTime,
  TrailingChevron,
  VenueButton,
  type OpenRcq,
} from "./rcq-parts";
import { FormatBadge, TwoInvitesBadge } from "./schedule-badges";
import type { Rcq } from "./schedule-schema";

/**
 * Upcoming RCQs as stacked cards, below 768px. The venue button stretches over its card, so a
 * click anywhere on the card is a click on that real button.
 */
export function RcqCards({ rcqs, onOpen }: { rcqs: readonly Rcq[]; onOpen: OpenRcq }) {
  return (
    <ul className="divide-border/15 divide-y md:hidden">
      {rcqs.map((rcq) => (
        <li
          key={rcq.id}
          data-testid="rcq-row"
          className="hover:bg-muted relative flex cursor-pointer items-center gap-2 py-3 pr-2 pl-5"
        >
          <div className="min-w-0 flex-1">
            <div className="font-mono text-xs font-bold">
              <RcqDate rcq={rcq} /> · <RcqTime rcq={rcq} />
            </div>
            <VenueButton rcq={rcq} onOpen={onOpen} stretched />
            <RcqPlace rcq={rcq} />
            <div className="mt-2 flex items-center gap-2">
              <FormatBadge format={rcq.format} />
              <TwoInvitesBadge invites={rcq.invites} />
            </div>
          </div>
          <TrailingChevron />
        </li>
      ))}
    </ul>
  );
}
