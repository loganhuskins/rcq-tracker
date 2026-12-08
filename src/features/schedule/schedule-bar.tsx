import { Download, ListChecks } from "lucide-react";
import { useRef, type RefObject } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { downloadCalendar } from "./calendar-download";
import { rcqEntry } from "./ics";
import type { Selection } from "./use-selection";

/**
 * A bar control: black border, the small shadow, 44px tall, a full-strength focus ring. Only its
 * colours animate: animating everything would animate the visibility it inherits from its state's
 * layer, leaving it unfocusable for a moment after the swap.
 */
const CONTROL =
  "h-11 border-2 border-border px-3 font-mono text-xs font-bold shadow-xs transition-colors focus-visible:border-border focus-visible:ring-ring";

export const SELECT_EVENTS_ID = "select-events";
export const UPCOMING_HEADING_ID = "upcoming-heading";

/** Swap the bar's state and move focus into the new one, since the control just pressed is hidden by it. */
function swap(change: () => void, target: RefObject<HTMLButtonElement | null>): void {
  flushSync(change);
  target.current?.focus();
}

/**
 * The bar under the header: "Upcoming RCQs" and "Select events", or the selection controls. Both
 * states share one grid cell, so the bar is as tall as the taller of them in either state; the
 * hidden one is `invisible`, which also takes it out of the accessibility tree and the tab order.
 * The heading stays exposed in both.
 */
export function ScheduleBar({
  selection,
  canSelect,
}: {
  selection: Selection;
  canSelect: boolean;
}) {
  const { selecting, selected } = selection;
  const startRef = useRef<HTMLButtonElement>(null);
  const firstControlRef = useRef<HTMLButtonElement>(null);
  return (
    <div data-testid="schedule-bar" className="border-border bg-card border-b-2">
      <div className="mx-auto grid max-w-7xl px-4 py-2 md:px-8">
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
            className={cn("text-base font-extrabold outline-none", selecting && "visible sr-only")}
          >
            Upcoming RCQs
          </h2>
          {canSelect ? (
            <Button
              id={SELECT_EVENTS_ID}
              ref={startRef}
              variant="outline"
              className={cn(CONTROL, "bg-card")}
              onClick={() => swap(selection.start, firstControlRef)}
            >
              <ListChecks aria-hidden />
              Select events
            </Button>
          ) : null}
        </div>
        {/* One row at every width: below 420px "Export selected" shows only its icon (the
            label stays in its accessible name) and the gaps tighten. */}
        <div
          className={cn(
            "col-start-1 row-start-1 flex min-h-11 items-center justify-between gap-2 min-[420px]:gap-3",
            !selecting && "invisible",
          )}
        >
          <div className="flex items-center gap-2 font-mono text-xs font-bold whitespace-nowrap min-[420px]:gap-3">
            <span aria-live="polite" className="tabular-nums">
              {selected.length} selected
            </span>
            <Button
              ref={firstControlRef}
              variant="link"
              className="text-foreground focus-visible:ring-ring h-11 px-1 font-mono text-xs font-bold underline transition-colors"
              onClick={selection.toggleAll}
            >
              {selection.allSelected ? "Deselect all" : "Select all"}
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              className={cn(CONTROL, "max-[419px]:w-11 max-[419px]:px-0")}
              disabled={selected.length === 0}
              onClick={() => downloadCalendar("oklahoma-rcqs.ics", selected.map(rcqEntry))}
            >
              <Download aria-hidden />
              <span className="max-[419px]:sr-only">Export selected</span>
            </Button>
            <Button
              variant="outline"
              className={cn(CONTROL, "bg-card")}
              onClick={() => swap(selection.exit, startRef)}
            >
              Exit
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
