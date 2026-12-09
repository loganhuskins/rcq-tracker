// Test-only route (see ../page.fixture.tsx): the snapshot's RCQs with one whose time is TBA and one
// whose date is not final, so tests of those two states do not depend on the owner's schedule.
import { unsettledSchedule } from "@/features/schedule/sample-rcqs.fixture";
import { ScheduleView } from "@/features/schedule/schedule-view";

const builtAt = Date.now();

export default function UnsettledFixturePage() {
  return <ScheduleView schedule={unsettledSchedule} builtAt={builtAt} />;
}
