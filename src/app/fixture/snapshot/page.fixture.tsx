// Test-only route (see ../page.fixture.tsx): the real Rounds and national events with three fixed
// RCQs, so tests of the page do not change whenever the owner's schedule does.
import { snapshotSchedule } from "@/features/schedule/sample-rcqs.fixture";
import { ScheduleView } from "@/features/schedule/schedule-view";

const builtAt = Date.now();

export default function SnapshotFixturePage() {
  return <ScheduleView schedule={snapshotSchedule} builtAt={builtAt} />;
}
