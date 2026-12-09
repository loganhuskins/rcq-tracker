import { useState } from "react";
import { Card } from "@/components/ui/card";
import type { DisclosureState } from "./disclosure";
import { type RcqSchedule, splitUpcoming } from "./lifecycle";
import { RcqCards } from "./rcq-cards";
import type { LaterRcqs, RowBehaviour } from "./rcq-parts";
import { RcqTable } from "./rcq-table";
import { RcqToolbar, UPCOMING_HEADING_ID } from "./rcq-toolbar";
import type { NationalEvent } from "./schedule-schema";
import { SURFACE } from "./surfaces";
import type { Selection } from "./use-selection";

/** Selection holds the Later RCQs open; otherwise they are as the visitor left them. */
function laterState(selecting: boolean, open: boolean): DisclosureState {
  if (selecting) return "held";
  return open ? "open" : "closed";
}

function NoRcqs() {
  return <p className="px-5 py-6 text-sm font-bold">No RCQs listed yet</p>;
}

/**
 * The upcoming RCQs under their toolbar band: the heading, the Displayed round's line, the RCs it
 * qualifies for and the selection controls; the first 8 RCQs, then the rest behind "Later RCQs",
 * closed until opened. Selection shows them all and holds the trigger; leaving it restores what
 * the visitor had. With no Round left, the heading and the empty line only.
 */
export function RcqSection({
  rcqs,
  relevantRcs,
  behaviour,
  selection,
}: {
  rcqs: RcqSchedule;
  relevantRcs: readonly NationalEvent[];
  behaviour: RowBehaviour;
  selection: Selection;
}) {
  const [laterOpen, setLaterOpen] = useState(false);
  const upcoming = rcqs.status === "round" ? rcqs.upcoming : [];
  const { first, later: laterRcqs } = splitUpcoming(upcoming);
  const later: LaterRcqs = {
    rcqs: laterRcqs,
    state: laterState(selection.selecting, laterOpen),
    onToggle: () => setLaterOpen((open) => !open),
  };
  return (
    <Card className={SURFACE}>
      <section aria-labelledby={UPCOMING_HEADING_ID}>
        <RcqToolbar rcqs={rcqs} relevantRcs={relevantRcs} selection={selection} />
        {upcoming.length === 0 ? (
          <NoRcqs />
        ) : (
          <>
            <RcqTable rcqs={first} later={later} behaviour={behaviour} />
            <RcqCards rcqs={first} later={later} behaviour={behaviour} />
          </>
        )}
      </section>
    </Card>
  );
}
