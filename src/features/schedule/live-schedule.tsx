"use client";

import { useState } from "react";
import { formatCount } from "./format";
import { lifecycle } from "./lifecycle";
import { NationalSection } from "./national-section";
import { PastEvents } from "./past-events";
import { RcqCard } from "./rcq-card";
import type { Schedule } from "./schedule-schema";
import { useNow } from "./use-now";

/**
 * The two schedule columns, from the lifecycle at the browser's current minute. The prerender
 * uses the build instant, so the exported HTML hydrates without a mismatch.
 */
export function LiveSchedule({ schedule, builtAt }: { schedule: Schedule; builtAt: number }) {
  const now = useNow(builtAt);
  // The RCQ whose details are open; the details themselves arrive with the next ticket.
  const [, setOpenRcqId] = useState<string>();
  const page = lifecycle(schedule, new Date(now));
  const rcqs = page.rcqs;
  return (
    <>
      <div data-testid="rcq-column" className="wide:col-span-7 flex flex-col gap-6">
        <RcqCard rcqs={rcqs} onOpen={setOpenRcqId} />
        {rcqs.status === "round" ? <PastEvents rcqs={rcqs.past} /> : null}
      </div>
      <div data-testid="national-column" className="wide:col-span-5 flex flex-col gap-8">
        <NationalSection
          id="rc-heading"
          title="US Regional Championships"
          visible={page.visibleRcs}
          hidden={page.futureRcs}
          hiddenLabel="Future seasons"
          hiddenCount={formatCount(page.futureRcs.length, "RC")}
        />
        <NationalSection
          id="spotlight-heading"
          title="Magic Spotlight Series"
          visible={page.nextSpotlight === undefined ? [] : [page.nextSpotlight]}
          hidden={page.moreSpotlights}
          hiddenLabel="More Spotlight events"
          hiddenCount={formatCount(page.moreSpotlights.length, "event")}
        />
      </div>
    </>
  );
}
