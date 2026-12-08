// Fails when the export in `out/` carries the test-only fixture route or any sample RCQ, so a
// production build never ships them. `pnpm check:full` runs it right after `pnpm build`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";

/** The venues of the sample RCQs in src/features/schedule/sample-rcqs.fixture.ts. */
export const sampleVenues = [
  "Tulsa Games",
  "Stillwater Gaming",
  "Edmond Dice",
  "Norman Cards",
  "Moore Hobby",
  "Card Kingdom OKC",
];

const FIXTURE_ROUTE = "fixture";

/** One message per leak: the fixture route's folder, or a file that names a sample venue. */
export function fixtureLeaks(root: string): string[] {
  const leaks: string[] = [];
  for (const path of readdirSync(root, { recursive: true, encoding: "utf8" }).toSorted()) {
    if (path === FIXTURE_ROUTE) leaks.push(`${path}: the test-only fixture route`);
    if (path.split(sep).includes(FIXTURE_ROUTE)) continue;
    const file = join(root, path);
    if (!statSync(file).isFile()) continue;
    const text = readFileSync(file, "utf8");
    for (const venue of sampleVenues) {
      if (text.includes(venue)) leaks.push(`${path}: names the sample venue "${venue}"`);
    }
  }
  return leaks;
}

if (import.meta.main) {
  const leaks = fixtureLeaks(resolve("out"));
  if (leaks.length > 0) {
    console.error(`The export in out/ contains test fixtures:\n${leaks.join("\n")}`);
    process.exit(1);
  }
  console.log("out/ has no fixture route and no sample RCQ.");
}
