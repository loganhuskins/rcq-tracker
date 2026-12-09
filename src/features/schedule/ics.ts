import { formatCount, formatFee } from "./format";
import { instantAt } from "./local-time";
import type { NationalEvent, Rcq } from "./schedule-schema";

/** An RCQ with no end time lasts this long. */
const defaultDurationMs = 8 * 60 * 60 * 1000;
const foldLimit = 75;

/** When an entry runs: from a start time in a zone, or over whole days. */
type EntryTiming =
  | {
      readonly kind: "timed";
      readonly date: string;
      readonly startTime: string;
      readonly endTime?: string;
      readonly timeZone: string;
    }
  | { readonly kind: "all-day"; readonly firstDay: string; readonly lastDay: string };

export type CalendarEntry = {
  /** The event id; the UID is derived from it so a single export and a batch agree. */
  readonly id: string;
  readonly title: string;
  readonly location?: string;
  readonly description?: string;
  readonly link?: string;
  /** The date is not final: the entry carries STATUS:TENTATIVE. */
  readonly tentative?: true;
} & EntryTiming;

function escapeText(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll(/\r\n|\r|\n/g, "\\n");
}

/** Fold a content line at 75 octets, counting UTF-8 bytes and never splitting a character. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const physical: string[] = [];
  let current = "";
  let bytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    // A continuation line spends one octet on its leading space.
    const limit = physical.length === 0 ? foldLimit : foldLimit - 1;
    if (bytes + size > limit) {
      physical.push(current);
      current = "";
      bytes = 0;
    }
    current += character;
    bytes += size;
  }
  physical.push(current);
  return physical.join("\r\n ");
}

function utcStamp(instant: Date): string {
  return instant
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z")
    .replaceAll(/[-:]/g, "");
}

function dateValue(date: string): string {
  return date.replaceAll("-", "");
}

function dayAfter(date: string): string {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

function eventLines(entry: CalendarEntry, stamp: Date): string[] {
  const lines = ["BEGIN:VEVENT", `UID:${entry.id}@rcq-tracker`, `DTSTAMP:${utcStamp(stamp)}`];
  switch (entry.kind) {
    case "timed": {
      const start = instantAt(entry.date, entry.startTime, entry.timeZone);
      const defaultEnd = new Date(start.getTime() + defaultDurationMs);
      const namedEnd =
        entry.endTime === undefined
          ? undefined
          : instantAt(entry.date, entry.endTime, entry.timeZone);
      // A daylight-saving change can put a later clock time at an earlier instant.
      const end = namedEnd !== undefined && namedEnd > start ? namedEnd : defaultEnd;
      lines.push(`DTSTART:${utcStamp(start)}`, `DTEND:${utcStamp(end)}`);
      break;
    }
    case "all-day":
      lines.push(
        `DTSTART;VALUE=DATE:${dateValue(entry.firstDay)}`,
        `DTEND;VALUE=DATE:${dateValue(dayAfter(entry.lastDay))}`,
      );
      break;
    default: {
      const unreachable: never = entry;
      return unreachable;
    }
  }
  if (entry.tentative === true) lines.push("STATUS:TENTATIVE");
  lines.push(`SUMMARY:${escapeText(entry.title)}`);
  if (entry.location !== undefined) lines.push(`LOCATION:${escapeText(entry.location)}`);
  if (entry.description !== undefined) lines.push(`DESCRIPTION:${escapeText(entry.description)}`);
  if (entry.link !== undefined) lines.push(`URL:${entry.link}`);
  lines.push("END:VEVENT");
  return lines;
}

/** The text of one `.ics` file holding every entry; `stamp` is the DTSTAMP of each. */
export function buildCalendar(entries: readonly CalendarEntry[], stamp: Date): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//rcq-tracker//Oklahoma RCQ Circuit//EN",
    "CALSCALE:GREGORIAN",
    ...entries.flatMap((entry) => eventLines(entry, stamp)),
    "END:VCALENDAR",
  ];
  return lines.map((line) => `${fold(line)}\r\n`).join("");
}

/** When an RCQ's entry runs: from its start time, or all day on its date while the time is TBA. */
function rcqTiming(rcq: Rcq): EntryTiming {
  switch (rcq.time.kind) {
    case "announced":
      return {
        kind: "timed",
        date: rcq.date,
        startTime: rcq.time.start,
        ...(rcq.time.end === undefined ? {} : { endTime: rcq.time.end }),
        timeZone: rcq.timezone,
      };
    case "tba":
      return { kind: "all-day", firstDay: rcq.date, lastDay: rcq.date };
    default: {
      const unreachable: never = rcq.time;
      return unreachable;
    }
  }
}

export function rcqEntry(rcq: Rcq): CalendarEntry {
  const title = `RCQ – ${rcq.venue} (${rcq.format})`;
  const details = [
    ...(rcq.fee === undefined ? [] : [`Entry fee: ${formatFee(rcq.fee)}`]),
    formatCount(rcq.invites, "invite"),
  ];
  return {
    ...rcqTiming(rcq),
    id: rcq.id,
    title: rcq.tentative === true ? `${title} – date not final` : title,
    location: `${rcq.venue}, ${rcq.address}`,
    description: details.join("\n"),
    ...(rcq.link === undefined ? {} : { link: rcq.link }),
    ...(rcq.tentative === true ? { tentative: true } : {}),
  };
}

function nationalEntry(event: NationalEvent, title: string): CalendarEntry {
  return {
    kind: "all-day",
    id: event.id,
    title,
    location: event.venue === undefined ? event.title : `${event.venue}, ${event.title}`,
    firstDay: event.firstDay,
    lastDay: event.lastDay,
    ...(event.link === undefined ? {} : { link: event.link }),
  };
}

export function rcEntry(event: NationalEvent): CalendarEntry {
  return nationalEntry(event, `Regional Championship – ${event.title}`);
}

export function spotlightEntry(event: NationalEvent): CalendarEntry {
  return nationalEntry(event, event.subtitle ?? `Magic Spotlight – ${event.title}`);
}
