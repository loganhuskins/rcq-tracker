import { ChevronRight } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { DisclosureButton, type DisclosureState } from "./disclosure";
import { formatCount, formatDate, formatTime } from "./format";
import { localDateTime } from "./local-time";
import { focusListStart } from "./rcq-toolbar";
import type { Rcq } from "./schedule-schema";

/** How the details were opened: only a keyboard open shows the close button's focus ring. */
export type OpenedBy = "keyboard" | "pointer";

/**
 * Opens an RCQ's details; the row or card around it calls the same callback. On close, focus
 * goes to the venue button marked with the RCQ's id that is shown at the time.
 */
type OpenRcq = (rcq: Rcq, openedBy: OpenedBy) => void;

/** What a row or card does: open the RCQ's details, or, while selecting, toggle its checkbox. */
export type RowBehaviour =
  | { readonly status: "browsing"; readonly onOpen: OpenRcq }
  | {
      readonly status: "selecting";
      readonly isSelected: (rcq: Rcq) => boolean;
      readonly onToggle: (rcq: Rcq) => void;
    };

/**
 * The upcoming RCQs after the first 8, behind "Later RCQs", and whether they show. While selecting
 * they show and the trigger is held, so Select all never selects an RCQ out of view.
 */
export type LaterRcqs = {
  readonly rcqs: readonly Rcq[];
  readonly state: DisclosureState;
  readonly onToggle: () => void;
};

/**
 * When the focused trigger leaves the page (the last later RCQ moved up as time passed), focus
 * moves the way it does when the details close with nowhere better to go, not to the page's body.
 * A ref cleanup runs before the trigger is removed, so it can still tell that it has focus.
 */
function keepFocusOnLeave(button: HTMLButtonElement | null): (() => void) | undefined {
  if (button === null) return undefined;
  return () => {
    if (document.activeElement === button) queueMicrotask(focusListStart);
  };
}

/** The "Later RCQs" trigger, with its count, for the content with this id. */
export function LaterTrigger({
  later,
  controls,
  className,
}: {
  later: LaterRcqs;
  controls: string;
  className: string;
}) {
  return (
    <DisclosureButton
      label="Later RCQs"
      count={formatCount(later.rcqs.length, "RCQ")}
      state={later.state}
      ref={keepFocusOnLeave}
      controls={controls}
      onToggle={later.onToggle}
      className={className}
    />
  );
}

export function isRowSelected(rcq: Rcq, behaviour: RowBehaviour): boolean {
  return behaviour.status === "selecting" && behaviour.isSelected(rcq);
}

/** A click on a table row away from its controls: open the details, or toggle the checkbox. */
export function activateRow(rcq: Rcq, behaviour: RowBehaviour): void {
  switch (behaviour.status) {
    case "browsing":
      behaviour.onOpen(rcq, "pointer");
      return;
    case "selecting":
      behaviour.onToggle(rcq);
      return;
    default: {
      const unreachable: never = behaviour;
      return unreachable;
    }
  }
}

/** The venue: its real button while browsing, plain text while selecting. */
export function RcqVenue({
  rcq,
  behaviour,
  stretched = false,
}: {
  rcq: Rcq;
  behaviour: RowBehaviour;
  stretched?: boolean;
}) {
  if (behaviour.status === "selecting") {
    return (
      <div data-venue={rcq.id} className="text-sm font-bold wrap-break-word whitespace-normal">
        {rcq.venue}
      </div>
    );
  }
  return <VenueButton rcq={rcq} onOpen={behaviour.onOpen} stretched={stretched} />;
}

/**
 * The venue name as the RCQ's real button; a long name wraps. It stops the click so a clickable
 * row does not open twice; `stretched` spreads its hit area over the nearest positioned ancestor
 * instead.
 */
function VenueButton({
  rcq,
  onOpen,
  stretched = false,
}: {
  rcq: Rcq;
  onOpen: OpenRcq;
  stretched?: boolean;
}) {
  return (
    <button
      type="button"
      data-venue={rcq.id}
      className={cn(
        "focus-visible:ring-ring block cursor-pointer rounded-sm text-left text-sm font-bold wrap-break-word whitespace-normal outline-none focus-visible:ring-3",
        stretched && "after:absolute after:inset-0",
      )}
      aria-label={`${rcq.venue}, ${formatDate(rcq.date)}`}
      onClick={(event) => {
        event.stopPropagation();
        // A click from Enter or Space has no pointer, so it counts no clicks.
        onOpen(rcq, event.detail === 0 ? "keyboard" : "pointer");
      }}
    >
      {rcq.venue}
    </button>
  );
}

export function RcqDate({ rcq }: { rcq: Rcq }) {
  return (
    <time dateTime={rcq.date} className="whitespace-nowrap">
      {formatDate(rcq.date)}
    </time>
  );
}

/**
 * The start time with its zone abbreviation, or "Time TBA" while it is not announced. Each stays on
 * one line, and "Time TBA" takes the width of the longest time ("12:00 PM CST"), so a card wraps
 * its date line, and is as tall, either way.
 */
export function RcqTime({ rcq }: { rcq: Rcq }) {
  switch (rcq.time.kind) {
    case "announced":
      return (
        <time
          dateTime={localDateTime(rcq.date, rcq.time.start, rcq.timezone)}
          className="whitespace-nowrap"
        >
          {formatTime(rcq.time.start, rcq.date, rcq.timezone)}
        </time>
      );
    case "tba":
      // A hidden "12:00 PM CST" under the text holds the width: hidden content is out of the
      // accessibility tree, and generated content is not part of the text.
      return (
        <span className="inline-grid whitespace-nowrap before:invisible before:col-start-1 before:row-start-1 before:content-['12:00_PM_CST']">
          <span className="col-start-1 row-start-1">Time TBA</span>
        </span>
      );
    default: {
      const unreachable: never = rcq.time;
      return unreachable;
    }
  }
}

export function RcqPlace({ rcq }: { rcq: Rcq }) {
  return (
    <div className="text-muted-foreground text-xs whitespace-normal">
      {rcq.city}, {rcq.state}
    </div>
  );
}

const EDGE = "inline-grid size-11 shrink-0 place-items-center";

/**
 * A card's padding: the 44px edge square leads while selecting and trails while browsing, and the
 * padding swaps sides with it, so the content keeps its width (and its line breaks, so its
 * height) and only moves right. A Past event's row pads the same way around an empty square.
 */
export function edgePadding(selecting: boolean): string {
  return selecting ? "pl-2 pr-5" : "pl-5 pr-2";
}

/**
 * The leading checkbox, only while selecting. On a card (`stretched`) its hit area spreads over
 * the whole card, so a click anywhere on it is a click on the checkbox; in a table row it is 44px
 * and the row's own click toggles it.
 */
export function RcqLeading({
  rcq,
  behaviour,
  stretched = false,
}: {
  rcq: Rcq;
  behaviour: RowBehaviour;
  stretched?: boolean;
}) {
  if (behaviour.status === "browsing") return null;
  return (
    <span data-testid="leading" className={cn(EDGE, !stretched && "relative")}>
      <Checkbox
        checked={behaviour.isSelected(rcq)}
        onCheckedChange={() => behaviour.onToggle(rcq)}
        // The row toggles on its own click; this click has toggled already.
        onClick={(event) => event.stopPropagation()}
        aria-label={`Select ${rcq.venue}, ${formatDate(rcq.date)}`}
        className={cn(
          "border-border bg-input data-checked:border-border focus-visible:border-border focus-visible:ring-ring size-5 cursor-pointer rounded-[6px] border-2",
          // Outside a 2px border, -14px makes a 44px hit area around the 20px box.
          stretched ? "static after:inset-0" : "after:-inset-3.5",
        )}
      />
    </span>
  );
}

/**
 * The trailing chevron, only while browsing. It stacks above a stretched venue button but lets
 * clicks through, so it opens the RCQ.
 */
export function RcqTrailing({ behaviour }: { behaviour: RowBehaviour }) {
  if (behaviour.status === "selecting") return null;
  return (
    <span data-testid="trailing" className={cn(EDGE, "pointer-events-none relative z-10")}>
      <ChevronRight aria-hidden className="size-5" />
    </span>
  );
}

/** An empty edge square, so a row without a control lines up with the rows that have one. */
export function EdgeSpacer({ className }: { className?: string }) {
  return <span aria-hidden className={cn(EDGE, className)} />;
}
