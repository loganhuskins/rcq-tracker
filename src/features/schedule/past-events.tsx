import { Card } from "@/components/ui/card";
import { Disclosure } from "./disclosure";
import { RcqDate } from "./rcq-parts";
import type { Rcq } from "./schedule-schema";
import { SURFACE } from "./surfaces";

/** The Displayed round's Past events, collapsed; absent when there are none. */
export function PastEvents({ rcqs }: { rcqs: readonly Rcq[] }) {
  if (rcqs.length === 0) return null;
  return (
    <Card className={SURFACE} data-testid="past-events">
      <Disclosure label="Past events" triggerClassName="px-5">
        <ul className="divide-border/15 border-border divide-y border-t-2 px-5 pb-2">
          {rcqs.map((rcq) => (
            <li
              key={rcq.id}
              className="flex flex-col justify-between gap-1 py-2.5 text-xs sm:flex-row sm:items-center"
            >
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
            </li>
          ))}
        </ul>
      </Disclosure>
    </Card>
  );
}
