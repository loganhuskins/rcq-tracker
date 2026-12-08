/** Calendar and clock maths in IANA zones, through the platform `Intl` APIs only. */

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

/** The instant a zone's wall clock reads `date` `time`. */
export function instantAt(date: string, time: string, timeZone: string): Date {
  const wallAsUtc = Date.parse(`${date}T${time}:00Z`);
  const offsetAt = (guess: number): number => {
    const { year, month, day, hour, minute, second } = partsOf(new Date(guess), timeZone);
    return Date.UTC(year, month - 1, day, hour, minute, second) - guess;
  };
  const first = wallAsUtc - offsetAt(wallAsUtc);
  return new Date(wallAsUtc - offsetAt(first));
}

/** The zone's short name (CST, CDT, PST) at a local date and time; derived, never stored. */
export function timeZoneAbbreviation(date: string, time: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" }).formatToParts(
    instantAt(date, time, timeZone),
  );
  return parts.find((part) => part.type === "timeZoneName")?.value ?? timeZone;
}
