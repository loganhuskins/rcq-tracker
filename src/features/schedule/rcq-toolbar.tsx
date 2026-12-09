import { Check, Download, ListChecks } from "lucide-react";
import { useRef, type RefObject } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { downloadCalendar } from "./calendar-download";
import { formatDateRange, formatQualifiesFor } from "./format";
import { rcqEntry } from "./ics";
import type { RcqSchedule } from "./lifecycle";
import type { NationalEvent, Round } from "./schedule-schema";
import { BAND } from "./surfaces";
import type { Selection } from "./use-selection";

/** A toolbar control: 44px tall, the shared press treatment, mono label. */
const CONTROL = "h-11 gap-1.5 px-2.5 font-mono text-xs font-bold";

const SELECT_EVENTS_ID = "select-events";
export const UPCOMING_HEADING_ID = "upcoming-heading";

/**
 * Focus "Select events", else the list's heading: where focus goes when the control it was on
 * has left the page.
 */
export function focusListStart(): void {
  [document.getElementById(SELECT_EVENTS_ID), document.getElementById(UPCOMING_HEADING_ID)]
    .filter((element) => element !== null)
    .find((element) => element.checkVisibility({ visibilityProperty: true }))
    ?.focus();
}

/** Swap the toolbar's state and move focus into the new one, since the control just pressed is hidden by it. */
function swap(change: () => void, target: RefObject<HTMLButtonElement | null>): void {
  flushSync(change);
  target.current?.focus();
}

/**
 * The Round's label and dates on one line, breaking only between the two at a narrow width, and
 * under it the RCs the Round's RCQs qualify for, when any is still to come. One paragraph, the
 * band's only one, so the band's one row under the controls holds both lines in either state.
 */
function RoundLine({
  round,
  relevantRcs,
}: {
  round: Round;
  relevantRcs: readonly NationalEvent[];
}) {
  const qualifiesFor = formatQualifiesFor(relevantRcs.map((event) => event.title));
  return (
    <p className="col-start-1 row-start-2 text-xs">
      <span className="block font-mono font-bold">
        <span className="whitespace-nowrap">{round.label} ·</span>{" "}
        <span className="whitespace-nowrap">{formatDateRange(round.startDate, round.endDate)}</span>
      </span>
      {qualifiesFor === undefined ? null : (
        <span className="mt-1 block font-semibold">{qualifiesFor}</span>
      )}
    </p>
  );
}

/**
 * The RCQ card's header band, which is the list's toolbar: "Upcoming RCQs" and "Select events",
 * or the selection controls, above the Round's line. Both states share one grid cell, whose
 * column never grows past the band ("minmax(0, 1fr)"), so the band is as tall as the taller of
 * them in either state; the hidden one is "invisible", which also takes it out of the
 * accessibility tree and the tab order. The heading stays exposed in both.
 */
export function RcqToolbar({
  rcqs,
  relevantRcs,
  selection,
}: {
  rcqs: RcqSchedule;
  relevantRcs: readonly NationalEvent[];
  selection: Selection;
}) {
  const { selecting, selected } = selection;
  const round = rcqs.status === "round" ? rcqs.round : undefined;
  const canSelect = rcqs.status === "round" && rcqs.upcoming.length > 0;
  const startRef = useRef<HTMLButtonElement>(null);
  const firstControlRef = useRef<HTMLButtonElement>(null);
  return (
    // Below a 27rem band (a container query, so it follows the room the band really has) the
    // selection row is compact: the count drops its word for a check mark, and "Export selected"
    // and "Select events" shorten; all keep their words for screen readers. 27rem fits the longest
    // row, "12 selected · Deselect all · Export selected · Exit", shadows included.
    <div
      data-testid="rcq-toolbar"
      className={cn(
        BAND,
        "bg-secondary text-secondary-foreground @container grid grid-cols-[minmax(0,1fr)] gap-y-2 max-sm:px-3",
      )}
    >
      <div
        data-testid="toolbar-idle"
        className={cn(
          "col-start-1 row-start-1 flex h-11 min-w-0 items-center justify-between gap-3",
          selecting && "invisible",
        )}
      >
        {/* Focusable from script only: focus lands here when closed details have nowhere better to go. */}
        <h2
          id={UPCOMING_HEADING_ID}
          tabIndex={-1}
          className={cn(
            "truncate text-lg font-extrabold outline-none sm:text-xl",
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
            Select <span className="@max-[27rem]:sr-only">events</span>
          </Button>
        ) : null}
      </div>
      <div
        data-testid="toolbar-selecting"
        className={cn(
          "col-start-1 row-start-1 flex h-11 min-w-0 items-center justify-between gap-1.5 @min-[27rem]:gap-3",
          !selecting && "invisible",
        )}
      >
        <div className="flex items-center gap-1.5 font-mono text-xs font-bold whitespace-nowrap @min-[27rem]:gap-3">
          <span
            aria-live="polite"
            aria-atomic="true"
            className="inline-flex items-center gap-1 tabular-nums"
          >
            <Check aria-hidden className="size-4 @min-[27rem]:hidden" />
            <span data-testid="selected-count">{selected.length}</span>
            <span className="@max-[27rem]:sr-only"> selected</span>
          </span>
          <Button
            ref={firstControlRef}
            variant="outline"
            className={cn(CONTROL, "@max-[27rem]:px-2")}
            onClick={selection.toggleAll}
          >
            {selection.allSelected ? "Deselect all" : "Select all"}
          </Button>
        </div>
        <div className="flex items-center gap-1.5 @min-[27rem]:gap-3">
          <Button
            variant="outline"
            className={cn(
              CONTROL,
              "bg-positive text-positive-foreground hover:bg-positive @max-[27rem]:w-11 @max-[27rem]:px-0",
            )}
            disabled={selected.length === 0}
            onClick={() => downloadCalendar("oklahoma-rcqs.ics", selected.map(rcqEntry))}
          >
            <Download aria-hidden />
            <span className="@max-[27rem]:sr-only">Export selected</span>
          </Button>
          <Button
            variant="outline"
            className={cn(CONTROL, "@max-[27rem]:px-2")}
            onClick={() => swap(selection.exit, startRef)}
          >
            Exit
          </Button>
        </div>
      </div>
      {round === undefined ? null : <RoundLine round={round} relevantRcs={relevantRcs} />}
    </div>
  );
}
