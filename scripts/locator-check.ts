// The Locator check: compares the Wizards event locator's RCQ Listings with the schedule and prints
// what it finds. It never edits the schedule. Run through `pnpm locator:check`; with `--report` it
// also opens and closes the check's GitHub issues through `gh`, as the weekly workflow does.
// See docs/development/locator-check.md.
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { z } from "zod";
import { compareWithLocator, type Finding } from "../src/features/locator-check/compare.ts";
import {
  fingerprintOf,
  planIssues,
  renderFailureIssue,
  renderFindingsIssue,
} from "../src/features/locator-check/issue.ts";
import {
  mergeListings,
  parseSearchPage,
  parseStore,
  searchCentres,
  searchUrl,
  searchWindow,
  storeUrl,
  type Listing,
  type Read,
  type Store,
} from "../src/features/locator-check/listings.ts";
import { defaultTimeZone, localDateOf } from "../src/features/schedule/local-time.ts";
import { realEntries } from "../src/features/schedule/schedule-data.ts";

const FINDINGS_LABEL = "locator-check";
const FAILING_LABEL = "locator-check-failing";
const OWNER = "loganhuskins";
/** Far more pages than a centre has; reaching it means the API never sent an empty page. */
const MAX_PAGES = 20;
const TIMEOUT_MS = 30_000;

function causeOf(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  return error.cause === undefined ? error.message : `${error.message} (${causeOf(error.cause)})`;
}

/** The JSON at `url`; a failed request, a status other than 200 or a body that is not JSON fails. */
async function fetchJson(what: string, url: string): Promise<Read<unknown>> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.status !== 200) {
      return { ok: false, message: `${what}: ${url} answered ${response.status}` };
    }
    const value: unknown = await response.json();
    return { ok: true, value };
  } catch (error) {
    return { ok: false, message: `${what}: the request to ${url} failed: ${causeOf(error)}` };
  }
}

/** Every page of one centre's search. */
async function fetchCentre(
  centre: (typeof searchCentres)[number],
  today: string,
): Promise<Read<Listing[]>> {
  const what = `the search around ${centre.name}`;
  const listings: Listing[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const response = await fetchJson(what, searchUrl(centre, page, searchWindow(today)));
    if (!response.ok) return response;
    const parsed = parseSearchPage(response.value);
    if (!parsed.ok) return { ok: false, message: `${what}: ${parsed.message}` };
    if (parsed.value.length === 0) return { ok: true, value: listings };
    listings.push(...parsed.value);
  }
  return { ok: false, message: `${what}: still had results after ${MAX_PAGES} pages` };
}

async function fetchListings(today: string): Promise<Read<Listing[]>> {
  const pages: Listing[][] = [];
  for (const centre of searchCentres) {
    const listings = await fetchCentre(centre, today);
    if (!listings.ok) return listings;
    pages.push(listings.value);
  }
  return mergeListings(pages);
}

/** The record of every store that has a Listing. */
async function fetchStores(listings: readonly Listing[]): Promise<Read<Store[]>> {
  const stores: Store[] = [];
  for (const storeId of new Set(listings.map((listing) => listing.storeId))) {
    const what = `the record of store ${storeId}`;
    const response = await fetchJson(what, storeUrl(storeId));
    if (!response.ok) return response;
    const store = parseStore(response.value);
    if (!store.ok) return { ok: false, message: `${what}: ${store.message}` };
    stores.push(store.value);
  }
  return { ok: true, value: stores };
}

async function check(today: string): Promise<Read<Finding[]>> {
  try {
    const listings = await fetchListings(today);
    if (!listings.ok) return listings;
    const stores = await fetchStores(listings.value);
    if (!stores.ok) return stores;
    const findings = compareWithLocator({
      entries: realEntries,
      listings: listings.value,
      stores: stores.value,
      today,
    });
    return { ok: true, value: findings };
  } catch (error) {
    // A bug, not an expected failure; still reported, so a broken check is never silent.
    return { ok: false, message: `the check threw: ${causeOf(error)}` };
  }
}

function gh(args: readonly string[]): string {
  return execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
}

const openIssuesSchema = z.array(z.object({ number: z.int(), body: z.string() }));

function openIssues(label: string): z.infer<typeof openIssuesSchema> {
  const args = ["issue", "list", "--label", label, "--state", "open", "--limit", "100"];
  return openIssuesSchema.parse(JSON.parse(gh([...args, "--json", "number,body"])));
}

/** Opens the issue and returns its link. */
function createIssue(issue: { title: string; body: string }, label: string): string {
  const args = ["issue", "create", "--title", issue.title, "--body", issue.body];
  return gh([...args, "--label", label, "--assignee", OWNER]).trim();
}

/** Opens and closes the check's issues as `planIssues` decides; returns what it did, for the log. */
function report(outcome: Read<Finding[]>, today: string, runLink: string | undefined): string[] {
  const plan = planIssues(
    !outcome.ok
      ? { kind: "failed" }
      : outcome.value.length === 0
        ? { kind: "no-findings" }
        : { kind: "findings", fingerprint: fingerprintOf(outcome.value) },
    { findings: openIssues(FINDINGS_LABEL), failures: openIssues(FAILING_LABEL) },
  );
  const done: string[] = [];
  let created: string | undefined;
  if (plan.create === "findings" && outcome.ok) {
    created = createIssue(renderFindingsIssue(outcome.value, today), FINDINGS_LABEL);
  } else if (plan.create === "failure" && !outcome.ok) {
    created = createIssue(renderFailureIssue(outcome.message, runLink, today), FAILING_LABEL);
  }
  if (created !== undefined) done.push(`Opened ${created}`);
  if (outcome.ok && outcome.value.length > 0 && created === undefined) {
    done.push("The open findings issue already reports these findings; it is left as it is.");
  }
  const run = runLink === undefined ? "" : ` (${runLink})`;
  const comments = {
    resolved: `The Locator check on ${today} found no findings${run}.`,
    superseded: `Superseded by ${created ?? "a newer issue"}: the findings changed.`,
    recovered: `The Locator check on ${today} ran again without failing${run}.`,
    "failed-again": `The check failed again; see ${created ?? "the newer issue"}.`,
  };
  for (const { number, why } of plan.close) {
    gh(["issue", "close", String(number), "--comment", comments[why]]);
    done.push(`Closed #${number} (${why})`);
  }
  return done;
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: { report: { type: "boolean", default: false }, "run-link": { type: "string" } },
  });
  const today = localDateOf(new Date(), defaultTimeZone);
  const outcome = await check(today);

  if (!outcome.ok) {
    console.error(`Locator check failed: ${outcome.message}`);
  } else if (outcome.value.length === 0) {
    console.log(`Locator check ${today}: no findings.`);
  } else {
    const issue = renderFindingsIssue(outcome.value, today);
    console.log(`# ${issue.title}\n\n${issue.body}`);
  }
  if (values.report) {
    try {
      for (const line of report(outcome, today, values["run-link"])) console.log(line);
    } catch (error) {
      // `gh` failed or answered something else than issues, so no issue can say so; the run fails.
      console.error(`Locator check could not update its GitHub issues: ${causeOf(error)}`);
      return 1;
    }
  } else {
    console.log(
      "Dry run: no GitHub issue was opened or closed. The weekly workflow passes --report.",
    );
  }
  return outcome.ok ? 0 : 1;
}

process.exitCode = await main();
