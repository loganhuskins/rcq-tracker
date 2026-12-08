import { Card } from "@/components/ui/card";
import { formatDateRange } from "./format";
import type { RcqSchedule } from "./lifecycle";
import { RcqCards } from "./rcq-cards";
import type { RowBehaviour } from "./rcq-parts";
import { RcqTable } from "./rcq-table";
import { SURFACE } from "./surfaces";

function NoRcqs() {
  return <p className="px-5 py-6 text-sm font-bold">No RCQs listed yet</p>;
}

/** The Displayed round's header and its upcoming RCQs; with no Round left, only the empty line. */
export function RcqSection({ rcqs, behaviour }: { rcqs: RcqSchedule; behaviour: RowBehaviour }) {
  if (rcqs.status === "no-round") {
    return (
      <Card className={SURFACE}>
        <NoRcqs />
      </Card>
    );
  }
  const { round, upcoming } = rcqs;
  return (
    <Card className={SURFACE}>
      <section aria-labelledby="round-heading">
        <div className="border-border bg-secondary text-secondary-foreground border-b-2 px-5 py-4">
          <h3 id="round-heading" className="text-lg font-extrabold sm:text-xl">
            {round.label}
          </h3>
          <p className="mt-0.5 font-mono text-xs font-bold">
            {formatDateRange(round.startDate, round.endDate)}
          </p>
        </div>
        {upcoming.length === 0 ? (
          <NoRcqs />
        ) : (
          <>
            <RcqTable rcqs={upcoming} behaviour={behaviour} />
            <RcqCards rcqs={upcoming} behaviour={behaviour} />
          </>
        )}
      </section>
    </Card>
  );
}
