"use client";

import { useState } from "react";
import { formatCount } from "./format";
import { lifecycle } from "./lifecycle";
import { NationalSection } from "./national-section";
import { PastEvents } from "./past-events";
import { RcqDetails, type ShownDetails } from "./rcq-details";
import type { RowBehaviour } from "./rcq-parts";
import { RcqSection } from "./rcq-section";
import { ScheduleBar } from "./schedule-bar";
import type { Schedule } from "./schedule-schema";
import { useNow } from "./use-now";
import { useSelection } from "./use-selection";

/**
 * The "Upcoming RCQs" bar and the two schedule columns, from the lifecycle at the browser's
 * current minute, with the selection and the open details. The prerender uses the build instant,
 * so the exported HTML hydrates without a mismatch.
 */
export function LiveSchedule({ schedule, builtAt }: { schedule: Schedule; builtAt: number }) {
  const now = useNow(builtAt);
  const page = lifecycle(schedule, new Date(now));
  const rcqs = page.rcqs;
  const upcoming = rcqs.status === "round" ? rcqs.upcoming : [];
  const selection = useSelection(upcoming);
  const [shown, setShown] = useState<ShownDetails | null>(null);
  const behaviour: RowBehaviour = selection.selecting
    ? { status: "selecting", isSelected: selection.isSelected, onToggle: selection.toggle }
    : { status: "browsing", onOpen: (rcq, opener) => setShown({ rcq, opener, open: true }) };
  const closeDetails = () =>
    setShown((current) => (current === null ? null : { ...current, open: false }));
  return (
    <>
      <ScheduleBar selection={selection} canSelect={upcoming.length > 0} />
      <div className="wide:grid-cols-12 wide:p-8 mx-auto grid max-w-7xl grid-cols-1 items-start gap-8 p-4 md:p-6">
        <div data-testid="rcq-column" className="wide:col-span-7 flex flex-col gap-6">
          <RcqSection rcqs={rcqs} behaviour={behaviour} />
          {rcqs.status === "round" ? <PastEvents rcqs={rcqs.past} /> : null}
        </div>
        <div data-testid="national-column" className="wide:col-span-5 flex flex-col gap-8">
          <NationalSection
            id="rc-heading"
            kind="rc"
            title="US Regional Championships"
            visible={page.visibleRcs}
            hidden={page.futureRcs}
            hiddenLabel="Future seasons"
            hiddenCount={formatCount(page.futureRcs.length, "RC")}
          />
          <NationalSection
            id="spotlight-heading"
            kind="spotlight"
            title="Magic Spotlight Series"
            visible={page.nextSpotlight === undefined ? [] : [page.nextSpotlight]}
            hidden={page.moreSpotlights}
            hiddenLabel="More Spotlight events"
            hiddenCount={formatCount(page.moreSpotlights.length, "event")}
          />
        </div>
      </div>
      <RcqDetails shown={shown} onClose={closeDetails} />
    </>
  );
}
