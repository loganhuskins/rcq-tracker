import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate, formatTime } from "./format";
import { localDateTime } from "./local-time";
import type { Rcq } from "./schedule-schema";

/** Opens an RCQ's details; the row or card around it calls the same callback. */
export type OpenRcq = (rcqId: string) => void;

/**
 * The venue name as the RCQ's real button; a long name wraps. It stops the click so a clickable
 * row does not open twice; `stretched` spreads its hit area over the nearest positioned ancestor
 * instead.
 */
export function VenueButton({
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
      className={cn(
        "focus-visible:ring-ring block cursor-pointer rounded-sm text-left text-sm font-bold wrap-break-word whitespace-normal outline-none focus-visible:ring-3",
        stretched && "after:absolute after:inset-0",
      )}
      aria-label={`${rcq.venue}, ${formatDate(rcq.date)}`}
      onClick={(event) => {
        event.stopPropagation();
        onOpen(rcq.id);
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

/**
 * The fixed 44px trailing space, so a row never shifts when its content changes. It stacks above
 * a stretched venue button but lets clicks through, so the chevron opens the RCQ; a control placed
 * here later (the selection checkbox) takes clicks back with `pointer-events-auto`.
 */
export function TrailingChevron() {
  return (
    <span
      data-testid="trailing"
      className="pointer-events-none relative z-10 inline-grid size-11 shrink-0 place-items-center"
    >
      <ChevronRight aria-hidden className="size-5" />
    </span>
  );
}
