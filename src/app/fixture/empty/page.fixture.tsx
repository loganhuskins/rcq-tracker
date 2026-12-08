// Test-only route (see ../page.fixture.tsx): the real Rounds and national events with no RCQs.
import { realSchedule } from "@/features/schedule/schedule-data";
import { ScheduleView } from "@/features/schedule/schedule-view";

const emptySchedule = { ...realSchedule, rcqs: [] };
const builtAt = Date.now();

export default function EmptyFixturePage() {
  return <ScheduleView schedule={emptySchedule} builtAt={builtAt} />;
}
