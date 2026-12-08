import { realSchedule } from "@/features/schedule/schedule-data";
import { ScheduleView } from "@/features/schedule/schedule-view";

// The page is prerendered when the build loads this module, so this is the build instant; the
// browser takes over from it.
const builtAt = Date.now();

export default function HomePage() {
  return <ScheduleView schedule={realSchedule} builtAt={builtAt} />;
}
