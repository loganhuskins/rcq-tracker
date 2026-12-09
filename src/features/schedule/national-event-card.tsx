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

/**
 * One RC or Spotlight, the same at every width. Unknown details are left out, never filled. Its
 * two actions sit side by side at the top right and the text flows around and under them, so the
 * card is as tall as its text.
 */
export function NationalEventCard({
  event,
  kind,
  level,
}: {
  event: NationalEvent;
  kind: NationalKind;
  /** Its heading's level: 3 under the section's h2, 4 under a group's h3. */
  level: 3 | 4;
}) {
  // A Spotlight is known by its name when it has one.
  const name = kind === "spotlight" ? (event.subtitle ?? event.title) : event.title;
  const Heading = level === 3 ? "h3" : "h4";
  return (
    <article className="border-border bg-muted flow-root rounded-lg border-2 py-3 pr-3 pl-4">
      <div data-testid="national-actions" className="float-right ml-3 flex gap-2 pb-1">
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
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Heading className="text-sm font-extrabold">{event.title}</Heading>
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
    </article>
  );
}
