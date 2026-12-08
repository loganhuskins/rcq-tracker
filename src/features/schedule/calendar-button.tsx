import { CalendarPlus } from "lucide-react";
import { downloadCalendar } from "./calendar-download";
import type { CalendarEntry } from "./ics";
import { ICON_ACTION } from "./surfaces";

/** A 44px icon button that downloads one event as `<id>.ics`; `label` names the event. */
export function CalendarButton({ label, entry }: { label: string; entry: CalendarEntry }) {
  return (
    <button
      type="button"
      className={ICON_ACTION}
      aria-label={`Add ${label} to calendar`}
      onClick={() => downloadCalendar(`${entry.id}.ics`, [entry])}
    >
      <CalendarPlus aria-hidden />
    </button>
  );
}
