// Test-only route (see ../page.fixture.tsx): twelve RCQs, more than the list shows before "Later
// RCQs", and an RC that no Round feeds, so tests of both do not depend on the owner's schedule.
import { longSchedule } from "@/features/schedule/sample-rcqs.fixture";
import { ScheduleView } from "@/features/schedule/schedule-view";

const builtAt = Date.now();

export default function LongFixturePage() {
  return <ScheduleView schedule={longSchedule} builtAt={builtAt} />;
}
