import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Disclosure } from "./disclosure";
import { EdgeSpacer, edgePadding, RcqDate } from "./rcq-parts";
import type { Rcq } from "./schedule-schema";
import { SURFACE } from "./surfaces";

/**
 * Where a Past event's text starts, so it lines up with the upcoming rows in both states: below
 * 768px it pads like a card, around an empty edge square; from 768px like the table, whose edge
 * column is 60px wide and whose cells have 16px of padding.
 */
function pastRowPadding(selecting: boolean): string {
  return cn(edgePadding(selecting), selecting ? "md:pr-4 md:pl-0" : "md:pr-0 md:pl-4");
}

/** As wide as the edge square or column, but with no height of its own. */
const SPACER = "h-0 md:w-15";

/**
 * The Displayed round's Past events, collapsed; absent when there are none. They have no
 * checkbox, but their text moves with the upcoming rows' when selection starts.
 */
export function PastEvents({ rcqs, selecting }: { rcqs: readonly Rcq[]; selecting: boolean }) {
  if (rcqs.length === 0) return null;
  return (
    <Card className={SURFACE} data-testid="past-events">
      <Disclosure label="Past events" triggerClassName="px-5">
        <ul className="divide-border/15 border-border divide-y border-t-2 pb-2">
          {rcqs.map((rcq) => (
            <li
              key={rcq.id}
              className={cn(
                "flex items-center gap-2 py-2.5 text-xs md:gap-4",
                pastRowPadding(selecting),
              )}
            >
              {selecting ? <EdgeSpacer className={SPACER} /> : null}
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-1 sm:flex-row sm:items-center">
                <div>
                  <div className="font-mono font-bold">
                    <RcqDate rcq={rcq} />
                  </div>
                  <div className="font-semibold">
                    {rcq.venue}{" "}
                    <span className="text-muted-foreground font-normal">
                      · {rcq.city}, {rcq.state}
                    </span>
                  </div>
                </div>
                <span className="text-muted-foreground font-mono">{rcq.format}</span>
              </div>
              {selecting ? null : <EdgeSpacer className={SPACER} />}
            </li>
          ))}
        </ul>
      </Disclosure>
    </Card>
  );
}
