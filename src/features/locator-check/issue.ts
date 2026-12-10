/**
 * The Locator check's GitHub issues: what a findings issue and a failure issue say, the fingerprint
 * that tells two runs' findings apart, and which issues a run opens and closes. Pure: the script
 * in scripts/locator-check.ts does what `planIssues` decides.
 */
import { createHash } from "node:crypto";
import { formatDate } from "../schedule/format.ts";
import type { Finding } from "./compare.ts";

type Issue = { readonly title: string; readonly body: string };

/** JSON with every object's keys in order, so equal findings always read the same. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) =>
    typeof inner === "object" && inner !== null && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).toSorted(([a], [b]) => a.localeCompare(b)))
      : inner,
  );
}

/** The same for the same findings in any order; different when any finding changes. */
export function fingerprintOf(findings: readonly Finding[]): string {
  const lines = findings.map((finding) => canonical(finding)).toSorted();
  return createHash("sha256").update(lines.join("\n")).digest("hex").slice(0, 16);
}

const FINGERPRINT = /<!-- locator-check-fingerprint: ([0-9a-f]{16}) -->/;

/** The fingerprint a findings issue's body carries; none when it has been edited away. */
export function fingerprintIn(body: string): string | undefined {
  return FINGERPRINT.exec(body)?.[1];
}

/**
 * Text the locator wrote, made safe to show: on one line, and with no backtick, so it cannot end
 * the code span or code block it is put in and is never read as markdown.
 */
function plain(text: string): string {
  return text.replaceAll("`", "'").replaceAll(/\s+/g, " ").trim();
}

const code = (text: string): string => `\`${plain(text)}\``;
/** A TypeScript string literal. */
const quoted = (text: string): string => JSON.stringify(plain(text));

/** A fenced block inside a list entry. */
function block(lines: readonly string[]): string[] {
  return ["  ```ts", ...lines.map((line) => `  ${line}`), "  ```"];
}

function entry(lines: readonly string[]): string[] {
  return ["{", ...lines.map((line) => `  ${line}`), "},"];
}

type FindingOf<Kind extends Finding["kind"]> = Extract<Finding, { kind: Kind }>;

function lackingLines(finding: FindingOf<"rcq-lacking" | "outside-rounds">): string[] {
  const { rcq, venue, eventId } = finding;
  const what = `- ${code(finding.listingName)} at ${code(finding.storeName)} on ${formatDate(rcq.date)} (event ${eventId}, format ${code(finding.locatorFormat)}).`;
  const rcqEntry = entry([
    `id: "${rcq.id}",`,
    finding.kind === "rcq-lacking"
      ? `round: "${finding.round}",`
      : `// round: no Round in the data covers ${rcq.date}`,
    `date: "${rcq.date}",`,
    `startTime: "${rcq.startTime}",`,
    `venue: "${rcq.venue}",`,
    rcq.format === undefined
      ? `// format: the site has no format for the locator's ${plain(finding.locatorFormat)}`
      : `format: "${rcq.format}",`,
    ...(rcq.fee === undefined ? [] : [`fee: ${rcq.fee},`]),
    `link: locatorLink("${rcq.venue}", ${eventId}),`,
  ]);
  if (venue === undefined) return [`${what} Add to \`rcqs\`:`, ...block(rcqEntry)];
  const venueEntry = entry([
    `id: "${venue.id}",`,
    `name: ${quoted(venue.name)},`,
    `city: ${quoted(venue.city)},`,
    `state: ${quoted(venue.state)},`,
    `address: ${quoted(venue.address)},`,
    ...(venue.timezone === undefined ? [] : [`timezone: "${venue.timezone}",`]),
    `locatorStoreId: ${venue.locatorStoreId},`,
  ]);
  return [
    `${what} The site does not have the store; add it to \`venues\`:`,
    ...block(venueEntry),
    "  Then add to `rcqs`:",
    ...block(rcqEntry),
  ];
}

function findingLines(finding: Finding): string[] {
  const rcq = "rcqId" in finding ? `- \`${finding.rcqId}\`` : "-";
  switch (finding.kind) {
    case "listing-found":
      return [
        `${rcq} is event ${finding.eventId}:`,
        ...block([`link: locatorLink("${finding.venueId}", ${finding.eventId}),`]),
      ];
    case "difference": {
      const site = finding.site === undefined ? "none" : code(finding.site);
      const what = `${rcq} ${finding.field}: the site has ${site}, the Listing (event ${finding.eventId}) has ${code(finding.listing)}`;
      return finding.line === undefined
        ? [`${what}. The site has no such format, so there is no line to paste.`]
        : [`${what}:`, ...block([finding.line])];
    }
    case "listing-gone":
      return [
        finding.status === undefined
          ? `${rcq}: event ${finding.eventId} is not in the search results.`
          : `${rcq}: event ${finding.eventId} has the status ${code(finding.status)}.`,
      ];
    case "rcq-lacking":
    case "outside-rounds":
      return lackingLines(finding);
    case "probable-match":
      return [
        `${rcq}: event ${finding.eventId} at ${code(finding.storeName)} (${code(finding.storeAddress)}). For venue \`${finding.venueId}\`:`,
        ...block([`locatorStoreId: ${finding.storeId},`]),
      ];
    case "ambiguous":
      return [`${rcq}: events ${finding.eventIds.join(" and ")}.`];
    default: {
      const unhandled: never = finding;
      return unhandled;
    }
  }
}

/** The headings, in the order the issue shows them, each with what its findings mean. */
const sections: readonly (readonly [Finding["kind"], heading: string, meaning: string])[] = [
  [
    "listing-found",
    "Listing found",
    "An RCQ without a link now has a Listing. Add the line to the RCQ.",
  ],
  [
    "difference",
    "Difference",
    "An RCQ differs from its Listing, or lacks a start time or fee the Listing has.",
  ],
  [
    "listing-gone",
    "Listing gone",
    "An RCQ links to a Listing that the locator no longer shows as scheduled.",
  ],
  [
    "rcq-lacking",
    "RCQ the site lacks",
    "A Listing from an Oklahoma store, or from a venue on the site, that matches no RCQ.",
  ],
  [
    "outside-rounds",
    "Outside the listed Rounds",
    "The same, dated in no Round the data holds. Add the Round first.",
  ],
  [
    "probable-match",
    "Probable match",
    "An Oklahoma store lists an RCQ in the city, on the date, of an RCQ whose venue has no `locatorStoreId`. If it is the venue's store, add the line to the venue.",
  ],
  ["ambiguous", "Ambiguous", "More than one Listing could be the RCQ's, so none was matched."],
];

/** The issue that reports a run's findings; `today` is the run's date in Central. */
export function renderFindingsIssue(findings: readonly Finding[], today: string): Issue {
  const lines = [
    `The Locator check on ${today} compared the Wizards event locator's RCQ Listings with \`src/features/schedule/schedule-data.ts\`. It changed nothing.`,
    "",
  ];
  for (const [kind, heading, meaning] of sections) {
    const found = findings.filter((finding) => finding.kind === kind);
    if (found.length === 0) continue;
    lines.push(`## ${heading}`, "", meaning, "", ...found.flatMap(findingLines), "");
  }
  lines.push(
    "---",
    "",
    "These lines are the Wizards event locator's claims, not confirmed facts. Confirm each one as `docs/development/adding-events.md` requires before using it. `invites` is never drafted.",
    "",
    `<!-- locator-check-fingerprint: ${fingerprintOf(findings)} -->`,
    "",
  );
  const count = findings.length === 1 ? "1 finding" : `${findings.length} findings`;
  return { title: `Locator check ${today}: ${count}`, body: lines.join("\n") };
}

/** The issue that reports a run that could not compare; `runLink` is its GitHub Actions run. */
export function renderFailureIssue(
  cause: string,
  runLink: string | undefined,
  today: string,
): Issue {
  const body = [
    `The Locator check on ${today} could not compare the Wizards event locator with the schedule, so it reported no findings either way.`,
    "",
    "```",
    cause.replaceAll("`", "'"),
    "```",
    "",
    `Run: ${runLink ?? "not run in GitHub Actions"}`,
    "",
    "The next run that succeeds closes this issue. See `docs/development/locator-check.md`.",
    "",
  ];
  return { title: `Locator check is failing (${today})`, body: body.join("\n") };
}

/** How a run ended: with findings, with none, or unable to compare. */
type CheckOutcome =
  | { readonly kind: "findings"; readonly fingerprint: string }
  | { readonly kind: "no-findings" }
  | { readonly kind: "failed" };

/** The open issues the check owns, by label. */
type OpenIssues = {
  readonly findings: readonly { readonly number: number; readonly body: string }[];
  readonly failures: readonly { readonly number: number }[];
};

type IssuePlan = {
  readonly create: "findings" | "failure" | undefined;
  readonly close: readonly {
    readonly number: number;
    /** `superseded` and `failed-again` issues are closed with a link to the one created. */
    readonly why: "resolved" | "superseded" | "recovered" | "failed-again";
  }[];
};

/**
 * Which issue a run opens and which it closes. Findings issues and failure issues never close
 * each other: a failed run leaves the findings issue, and a run that succeeds closes the failure.
 */
export function planIssues(outcome: CheckOutcome, open: OpenIssues): IssuePlan {
  const close = (
    issues: readonly { readonly number: number }[],
    why: IssuePlan["close"][number]["why"],
  ): IssuePlan["close"] => issues.map(({ number }) => ({ number, why }));

  switch (outcome.kind) {
    case "failed":
      return { create: "failure", close: close(open.failures, "failed-again") };
    case "no-findings":
      return {
        create: undefined,
        close: [...close(open.failures, "recovered"), ...close(open.findings, "resolved")],
      };
    case "findings": {
      const recovered = close(open.failures, "recovered");
      const unchanged = open.findings.some(
        (issue) => fingerprintIn(issue.body) === outcome.fingerprint,
      );
      return unchanged
        ? { create: undefined, close: recovered }
        : { create: "findings", close: [...recovered, ...close(open.findings, "superseded")] };
    }
    default: {
      const unhandled: never = outcome;
      return unhandled;
    }
  }
}
