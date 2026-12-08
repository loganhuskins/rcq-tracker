import { CalendarDays, ExternalLink } from "lucide-react";
import { CalendarButton } from "./calendar-button";
import { formatDateRange } from "./format";
import { rcEntry, spotlightEntry, type CalendarEntry } from "./ics";
import { FormatBadge } from "./schedule-badges";
import type { NationalEvent } from "./schedule-schema";
import { ICON_ACTION } from "./surfaces";

/** Which National event a card shows: it decides the calendar entry's title. */
export type NationalKind = "rc" | "spotlight";

function calendarEntry(event: NationalEvent, kind: NationalKind): CalendarEntry {
  switch (kind) {
    case "rc":
      return rcEntry(event);
    case "spotlight":
      return spotlightEntry(event);
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
}

/** One RC or Spotlight, the same at every width. Unknown details are left out, never filled. */
export function NationalEventCard({ event, kind }: { event: NationalEvent; kind: NationalKind }) {
  // A Spotlight is known by its name when it has one.
  const name = kind === "spotlight" ? (event.subtitle ?? event.title) : event.title;
  return (
    <article className="border-border bg-muted rounded-lg border-2 py-3 pr-3 pl-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="text-sm font-extrabold">{event.title}</h3>
            {event.format === undefined ? null : <FormatBadge format={event.format} />}
          </div>
          {event.subtitle === undefined ? null : (
            <p className="mt-0.5 text-xs font-bold">{event.subtitle}</p>
          )}
          {event.venue === undefined ? null : (
            <p className="text-muted-foreground mt-0.5 text-xs">{event.venue}</p>
          )}
          <p className="mt-1.5 flex items-center gap-1.5 font-mono text-xs font-bold">
            <CalendarDays aria-hidden className="size-3.5" />
            {formatDateRange(event.firstDay, event.lastDay)}
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2">
          {event.link === undefined ? null : (
            <a
              className={ICON_ACTION}
              href={event.link}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Event information for ${event.title} (opens in a new tab)`}
            >
              <ExternalLink aria-hidden />
            </a>
          )}
          <CalendarButton label={name} entry={calendarEntry(event, kind)} />
        </div>
      </div>
    </article>
  );
}
