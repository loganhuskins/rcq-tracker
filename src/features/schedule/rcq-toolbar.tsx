import { Check, Download, ListChecks } from "lucide-react";
import { useRef, type RefObject } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { downloadCalendar } from "./calendar-download";
import { formatDateRange } from "./format";
import { rcqEntry } from "./ics";
import type { Round } from "./schedule-schema";
import { BAND } from "./surfaces";
import type { Selection } from "./use-selection";

/** A toolbar control: 44px tall, the shared press treatment, mono label. */
const CONTROL = "h-11 gap-1.5 px-2.5 font-mono text-xs font-bold";

export const SELECT_EVENTS_ID = "select-events";
export const UPCOMING_HEADING_ID = "upcoming-heading";

/** Swap the toolbar's state and move focus into the new one, since the control just pressed is hidden by it. */
function swap(change: () => void, target: RefObject<HTMLButtonElement | null>): void {
  flushSync(change);
  target.current?.focus();
}

/** The Round's label and dates on one line, breaking only between the two at a narrow width. */
function RoundLine({ round }: { round: Round }) {
  return (
    <p className="col-start-1 row-start-2 font-mono text-xs font-bold">
      <span className="whitespace-nowrap">{round.label} ·</span>{" "}
      <span className="whitespace-nowrap">{formatDateRange(round.startDate, round.endDate)}</span>
    </p>
  );
}

/**
 * The RCQ card's header band, which is the list's toolbar: "Upcoming RCQs" and "Select events",
 * or the selection controls, above the Round's line. Both states share one grid cell, so the band
 * is as tall as the taller of them in either state; the hidden one is `invisible`, which also takes
 * it out of the accessibility tree and the tab order. The heading stays exposed in both.
 */
export function RcqToolbar({
  selection,
  round,
  canSelect,
}: {
  selection: Selection;
  round: Round | undefined;
  canSelect: boolean;
}) {
  const { selecting, selected } = selection;
  const startRef = useRef<HTMLButtonElement>(null);
  const firstControlRef = useRef<HTMLButtonElement>(null);
  return (
    <div
      data-testid="rcq-toolbar"
      className={cn(BAND, "bg-secondary grid gap-x-3 px-3 min-[420px]:px-5")}
    >
      <div
        className={cn(
          "col-start-1 row-start-1 flex min-h-11 items-center justify-between gap-3",
          selecting && "invisible",
        )}
      >
        {/* Focusable from script only: focus lands here when closed details have nowhere better to go. */}
        <h2
          id={UPCOMING_HEADING_ID}
          tabIndex={-1}
          className={cn(
            "text-lg font-extrabold outline-none sm:text-xl",
            // Still exposed while selecting, and still taking its room, so the band keeps its height.
            selecting && "pointer-events-none visible opacity-0",
          )}
        >
          Upcoming RCQs
        </h2>
        {canSelect ? (
          <Button
            id={SELECT_EVENTS_ID}
            ref={startRef}
            variant="outline"
            className={CONTROL}
            onClick={() => swap(selection.start, firstControlRef)}
          >
            <ListChecks aria-hidden />
            {/* "Select" alone below 420px; the button keeps its whole name. */}
            Select <span className="max-[419px]:sr-only">events</span>
          </Button>
        ) : null}
      </div>
      {/* One row at every width: below 420px the count drops its word for a check mark and
          "Export selected" shows only its icon (both keep their words for screen readers). */}
      <div
        className={cn(
          "col-start-1 row-start-1 flex min-h-11 items-center justify-between gap-1.5 min-[420px]:gap-3",
          !selecting && "invisible",
        )}
      >
        <div className="flex items-center gap-1.5 font-mono text-xs font-bold whitespace-nowrap min-[420px]:gap-3">
          <span aria-live="polite" className="inline-flex items-center gap-1 tabular-nums">
            <Check aria-hidden className="size-4 min-[420px]:hidden" />
            <span data-testid="selected-count">{selected.length}</span>
            <span className="max-[419px]:sr-only"> selected</span>
          </span>
          <Button
            ref={firstControlRef}
            variant="outline"
            className={CONTROL}
            onClick={selection.toggleAll}
          >
            {selection.allSelected ? "Deselect all" : "Select all"}
          </Button>
        </div>
        <div className="flex items-center gap-1.5 min-[420px]:gap-3">
          <Button
            variant="outline"
            className={cn(
              CONTROL,
              "bg-premium text-premium-foreground hover:bg-premium max-[419px]:w-11 max-[419px]:px-0",
            )}
            disabled={selected.length === 0}
            onClick={() => downloadCalendar("oklahoma-rcqs.ics", selected.map(rcqEntry))}
          >
            <Download aria-hidden />
            <span className="max-[419px]:sr-only">Export selected</span>
          </Button>
          <Button
            variant="outline"
            className={CONTROL}
            onClick={() => swap(selection.exit, startRef)}
          >
            Exit
          </Button>
        </div>
      </div>
      {round === undefined ? null : <RoundLine round={round} />}
    </div>
  );
}
