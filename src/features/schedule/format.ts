import { timeZoneAbbreviation } from "./local-time.ts";

/** A calendar date has no zone; format it as UTC so the machine's zone never shifts the day. */
function dateParts(date: string): { year: string; month: string; day: string; weekday: string } {
  const instant = new Date(`${date}T00:00:00Z`);
  const part = (options: Intl.DateTimeFormatOptions): string =>
    new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(instant);
  return {
    year: part({ year: "numeric" }),
    month: part({ month: "short" }),
    day: part({ day: "numeric" }),
    weekday: part({ weekday: "short" }),
  };
}

/** "Sat, Nov 21, 2026" */
export function formatDate(date: string): string {
  const { weekday, month, day, year } = dateParts(date);
  return `${weekday}, ${month} ${day}, ${year}`;
}

/** "10:00 AM CST": the abbreviation is derived from the zone and the date. */
export function formatTime(time: string, date: string, timeZone: string): string {
  const [hourText = "0", minute = "00"] = time.split(":");
  const hour = Number(hourText);
  const clock = `${hour % 12 === 0 ? 12 : hour % 12}:${minute} ${hour < 12 ? "AM" : "PM"}`;
  return `${clock} ${timeZoneAbbreviation(date, time, timeZone)}`;
}

/** "$25", "$25.50": whole dollars drop the cents. */
export function formatFee(fee: number): string {
  return Number.isInteger(fee) ? `$${fee}` : `$${fee.toFixed(2)}`;
}

/** A Google Maps search for a venue at its address. */
export function mapsSearchLink(venue: string, address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue}, ${address}`)}`;
}

/** A keyless Google Maps frame of a venue at its address. */
export function mapsEmbedLink(venue: string, address: string): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(`${venue}, ${address}`)}&output=embed`;
}

/** "4 RCs", "1 event": a disclosure's count. */
export function formatCount(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/** "Round 3" from the label "2026–27 · Round 3": the part after the last " · ". */
export function formatRoundName(label: string): string {
  return label.split(" · ").at(-1) ?? label;
}

/**
 * "Qualifies for Louisville, KY and Richmond, VA": the RCs the listed RCQs lead to. Three or more
 * are separated by semicolons, since each name already holds a comma. Nothing with no RC.
 */
export function formatQualifiesFor(titles: readonly string[]): string | undefined {
  const last = titles.at(-1);
  if (last === undefined) return undefined;
  const rest = titles.slice(0, -1);
  if (rest.length === 0) return `Qualifies for ${last}`;
  if (rest.length === 1) return `Qualifies for ${rest.join("")} and ${last}`;
  return `Qualifies for ${rest.join("; ")}; and ${last}`;
}

/** "Jan 22–24, 2027", "Jan 30 – Feb 2, 2027", "Dec 30, 2026 – Jan 2, 2027". */
export function formatDateRange(firstDay: string, lastDay: string): string {
  const first = dateParts(firstDay);
  const last = dateParts(lastDay);
  if (firstDay === lastDay) return `${first.month} ${first.day}, ${first.year}`;
  if (first.year !== last.year) {
    return `${first.month} ${first.day}, ${first.year} – ${last.month} ${last.day}, ${last.year}`;
  }
  if (first.month !== last.month) {
    return `${first.month} ${first.day} – ${last.month} ${last.day}, ${last.year}`;
  }
  return `${first.month} ${first.day}–${last.day}, ${last.year}`;
}
