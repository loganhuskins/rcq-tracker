/**
 * Calendar and clock maths in IANA zones, through the platform `Intl` APIs only. The browser
 * imports this module, so it must stay free of Zod and the schedule schema.
 */

/** The timezone an RCQ uses unless its entry names another, and the one Rounds and National events are dated in. */
export const defaultTimeZone = "America/Chicago";

type ClockParts = {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
};

function partsOf(instant: Date, timeZone: string): ClockParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(instant);
  const read = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    // With hour12 off, some engines write midnight as 24.
    hour: read("hour") % 24,
    minute: read("minute"),
    second: read("second"),
  };
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** The calendar day (`YYYY-MM-DD`) an instant falls on in a zone. */
export function localDateOf(instant: Date, timeZone: string): string {
  const { year, month, day } = partsOf(instant, timeZone);
  return `${String(year).padStart(4, "0")}-${pad(month)}-${pad(day)}`;
}

/** The wall-clock time (`HH:MM`) a zone reads at an instant. */
export function localTimeOf(instant: Date, timeZone: string): string {
  const { hour, minute } = partsOf(instant, timeZone);
  return `${pad(hour)}:${pad(minute)}`;
}

/**
 * The instant a zone's wall clock reads `date` `time`, the same way in every zone:
 * - a time that does not exist (the clock springs forward over it) is read with the offset in
 *   force before the change, so it lands the length of the gap later (02:30 becomes 03:30);
 * - a time that happens twice (the clock falls back) is the earlier of the two.
 */
export function instantAt(date: string, time: string, timeZone: string): Date {
  const wallAsUtc = Date.parse(`${date}T${time}:00Z`);
  const offsetAt = (instant: number): number => {
    const { year, month, day, hour, minute, second } = partsOf(new Date(instant), timeZone);
    return Date.UTC(year, month - 1, day, hour, minute, second) - instant;
  };
  const dayMs = 24 * 60 * 60 * 1000;
  const before = offsetAt(wallAsUtc - dayMs);
  const after = offsetAt(wallAsUtc + dayMs);
  // An offset is right when the zone really reads that wall time at the instant it implies.
  const valid = [before, after]
    .map((offset) => wallAsUtc - offset)
    .filter((instant) => wallAsUtc - instant === offsetAt(instant));
  return new Date(valid.length === 0 ? wallAsUtc - before : Math.min(...valid));
}

/**
 * A local date and time with the zone's UTC offset, as a `<time dateTime>` value:
 * `2026-12-13T13:00-06:00`. It names the same instant as `instantAt`.
 */
export function localDateTime(date: string, time: string, timeZone: string): string {
  const offsetMinutes = Math.round(
    (Date.parse(`${date}T${time}:00Z`) - instantAt(date, time, timeZone).getTime()) / 60_000,
  );
  const sign = offsetMinutes < 0 ? "-" : "+";
  const size = Math.abs(offsetMinutes);
  return `${date}T${time}${sign}${pad(Math.floor(size / 60))}:${pad(size % 60)}`;
}

/** The zone's short name (CST, CDT, PST) at a local date and time; derived, never stored. */
export function timeZoneAbbreviation(date: string, time: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" }).formatToParts(
    instantAt(date, time, timeZone),
  );
  return parts.find((part) => part.type === "timeZoneName")?.value ?? timeZone;
}
