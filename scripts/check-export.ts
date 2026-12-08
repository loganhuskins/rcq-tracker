// Fails when the export in `out/` carries the test-only fixture route or any sample RCQ, or ships
// Zod or the schedule schema to the browser. `pnpm check:full` runs it right after `pnpm build`.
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
  "Hidden Dragon Games & Collectibles of Oklahoma City",
];

const FIXTURE_ROUTE = "fixture";
const BROWSER_CODE = join("_next", "static");
/** Zod's own issue code, and a message only the schedule schema has: the data is validated at build. */
const SCHEMA_MARKERS = ["invalid_type", "must be a canonical IANA timezone"];

/**
 * One message per problem: the fixture route's folder, a file that names a sample venue, or
 * browser JavaScript that carries Zod or the schedule schema.
 */
export function exportProblems(root: string): string[] {
  const problems: string[] = [];
  for (const path of readdirSync(root, { recursive: true, encoding: "utf8" }).toSorted()) {
    if (path === FIXTURE_ROUTE) problems.push(`${path}: the test-only fixture route`);
    if (path.split(sep).includes(FIXTURE_ROUTE)) continue;
    const file = join(root, path);
    if (!statSync(file).isFile()) continue;
    const text = readFileSync(file, "utf8");
    for (const venue of sampleVenues) {
      if (text.includes(venue)) problems.push(`${path}: names the sample venue "${venue}"`);
    }
    if (path.startsWith(BROWSER_CODE) && SCHEMA_MARKERS.some((marker) => text.includes(marker))) {
      problems.push(`${path}: ships Zod or the schedule schema to the browser`);
    }
  }
  return problems;
}

if (import.meta.main) {
  const problems = exportProblems(resolve("out"));
  if (problems.length > 0) {
    console.error(`The export in out/ is not fit to publish:\n${problems.join("\n")}`);
    process.exit(1);
  }
  console.log("out/ has no fixture route, no sample RCQ and no Zod in the browser code.");
}
