import { Star } from "lucide-react";
import { LiveSchedule } from "./live-schedule";
import type { Schedule } from "./schedule-schema";

/**
 * The whole page for a schedule: header, the "Upcoming RCQs" bar, the schedule columns and the
 * footer. Only the bar and the columns run in the browser; `builtAt` is the instant the page is
 * prerendered.
 */
export function ScheduleView({ schedule, builtAt }: { schedule: Schedule; builtAt: number }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-border bg-card border-b-2">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 md:px-8">
          <span className="border-border bg-primary text-primary-foreground grid size-9 place-items-center rounded-lg border-2">
            <Star aria-hidden className="size-4 fill-current" />
          </span>
          <h1 className="text-lg font-extrabold tracking-tight md:text-xl">Oklahoma RCQ Circuit</h1>
        </div>
      </header>

      <main className="flex-1">
        <LiveSchedule schedule={schedule} builtAt={builtAt} />
      </main>

      <footer className="border-border bg-card text-muted-foreground border-t-2 px-4 py-5 text-xs md:px-8">
        <p className="mx-auto max-w-7xl">
          Unofficial community schedule. Not affiliated with Wizards of the Coast or Star City
          Games.
        </p>
      </footer>
    </div>
  );
}
