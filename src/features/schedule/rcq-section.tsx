import { Card } from "@/components/ui/card";
import type { RcqSchedule } from "./lifecycle";
import { RcqCards } from "./rcq-cards";
import type { RowBehaviour } from "./rcq-parts";
import { RcqTable } from "./rcq-table";
import { RcqToolbar, UPCOMING_HEADING_ID } from "./rcq-toolbar";
import { SURFACE } from "./surfaces";
import type { Selection } from "./use-selection";

function NoRcqs() {
  return <p className="px-5 py-6 text-sm font-bold">No RCQs listed yet</p>;
}

/**
 * The upcoming RCQs under their toolbar band: the heading, the Displayed round's line and the
 * selection controls. With no Round left, the heading and the empty line only.
 */
export function RcqSection({
  rcqs,
  behaviour,
  selection,
}: {
  rcqs: RcqSchedule;
  behaviour: RowBehaviour;
  selection: Selection;
}) {
  const round = rcqs.status === "round" ? rcqs.round : undefined;
  const upcoming = rcqs.status === "round" ? rcqs.upcoming : [];
  return (
    <Card className={SURFACE}>
      <section aria-labelledby={UPCOMING_HEADING_ID}>
        <RcqToolbar selection={selection} round={round} canSelect={upcoming.length > 0} />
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
