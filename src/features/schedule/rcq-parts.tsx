import { ChevronRight } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { formatDate, formatTime } from "./format";
import { localDateTime } from "./local-time";
import type { Rcq } from "./schedule-schema";

/**
 * Opens an RCQ's details; the row or card around it calls the same callback. `opener` is the
 * venue button, which gets focus back when the details close.
 */
type OpenRcq = (rcq: Rcq, opener: HTMLElement) => void;

/** What a row or card does: open the RCQ's details, or, while selecting, toggle its checkbox. */
export type RowBehaviour =
  | { readonly status: "browsing"; readonly onOpen: OpenRcq }
  | {
      readonly status: "selecting";
      readonly isSelected: (rcq: Rcq) => boolean;
      readonly onToggle: (rcq: Rcq) => void;
    };

export function isRowSelected(rcq: Rcq, behaviour: RowBehaviour): boolean {
  return behaviour.status === "selecting" && behaviour.isSelected(rcq);
}

/** A click on a table row away from its controls: open the details from the row's venue button, or toggle. */
export function activateRow(rcq: Rcq, behaviour: RowBehaviour, row: HTMLElement): void {
  switch (behaviour.status) {
    case "browsing": {
      const opener = row.querySelector<HTMLButtonElement>("button[data-venue]");
      if (opener !== null) behaviour.onOpen(rcq, opener);
      return;
    }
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
    return <div className="text-sm font-bold wrap-break-word whitespace-normal">{rcq.venue}</div>;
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
      data-venue
      className={cn(
        "focus-visible:ring-ring block cursor-pointer rounded-sm text-left text-sm font-bold wrap-break-word whitespace-normal outline-none focus-visible:ring-3",
        stretched && "after:absolute after:inset-0",
      )}
      aria-label={`${rcq.venue}, ${formatDate(rcq.date)}`}
      onClick={(event) => {
        event.stopPropagation();
        onOpen(rcq, event.currentTarget);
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

/** The start time with its zone abbreviation, kept on one line. */
export function RcqTime({ rcq }: { rcq: Rcq }) {
  return (
    <time
      dateTime={localDateTime(rcq.date, rcq.startTime, rcq.timezone)}
      className="whitespace-nowrap"
    >
      {formatTime(rcq.startTime, rcq.date, rcq.timezone)}
    </time>
  );
}

export function RcqPlace({ rcq }: { rcq: Rcq }) {
  return (
    <div className="text-muted-foreground text-xs whitespace-normal">
      {rcq.city}, {rcq.state}
    </div>
  );
}

const TRAILING = "inline-grid size-11 shrink-0 place-items-center";

/**
 * The fixed 44px trailing space, so a row never shifts when its content changes: the chevron
 * while browsing, the checkbox while selecting. The chevron stacks above a stretched venue button
 * but lets clicks through, so it opens the RCQ. On a card (`stretched`) the checkbox's hit area
 * spreads over the whole card, so a click anywhere on it is a click on the checkbox; in a table
 * row it is 44px and the row's own click toggles it.
 */
export function RcqTrailing({
  rcq,
  behaviour,
  stretched = false,
}: {
  rcq: Rcq;
  behaviour: RowBehaviour;
  stretched?: boolean;
}) {
  if (behaviour.status === "browsing") {
    return (
      <span data-testid="trailing" className={cn(TRAILING, "pointer-events-none relative z-10")}>
        <ChevronRight aria-hidden className="size-5" />
      </span>
    );
  }
  return (
    <span data-testid="trailing" className={cn(TRAILING, !stretched && "relative")}>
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
