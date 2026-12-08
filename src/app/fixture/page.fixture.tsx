// Test-only route: a route only in the e2e build (`E2E_FIXTURE=1`, see `pageExtensions` in
// next.config.ts), so the sample RCQs never reach the production export.
import { sampleSchedule } from "@/features/schedule/sample-rcqs.fixture";
import { ScheduleView } from "@/features/schedule/schedule-view";

const builtAt = Date.now();

export default function FixturePage() {
  return <ScheduleView schedule={sampleSchedule} builtAt={builtAt} />;
}
