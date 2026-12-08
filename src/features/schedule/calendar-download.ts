import { buildCalendar, type CalendarEntry } from "./ics";

/** Save one `.ics` file holding the entries, stamped with the current instant. */
export function downloadCalendar(fileName: string, entries: readonly CalendarEntry[]): void {
  const text = buildCalendar(entries, new Date());
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  // Safari, iOS and Firefox read the Blob after the click returns, and revoking the URL too soon
  // cancels the download; 40 seconds is the delay FileSaver.js settled on.
  setTimeout(() => URL.revokeObjectURL(url), 40_000);
}
