import { describe, expect, it } from "vitest";
import type { Finding } from "./compare.ts";
import {
  fingerprintIn,
  fingerprintOf,
  planIssues,
  renderFailureIssue,
  renderFindingsIssue,
} from "./issue.ts";

const found: Finding = {
  kind: "listing-found",
  rcqId: "5oz-knights-2027-01-10",
  venueId: "5oz-knights",
  eventId: 12500001,
};
const feeDiffers: Finding = {
  kind: "difference",
  rcqId: "mana-refuge-2027-01-16",
  eventId: 12400522,
  field: "fee",
  site: "$25",
  listing: "$30.50",
  line: "fee: 30.5,",
};
const timeLacking: Finding = {
  kind: "difference",
  rcqId: "mithril-adventures-2027-03-06",
  eventId: 12500003,
  field: "startTime",
  site: undefined,
  listing: "13:00",
  line: 'startTime: "13:00",',
};
const oddFormat: Finding = {
  kind: "difference",
  rcqId: "mana-refuge-2027-01-16",
  eventId: 12400522,
  field: "format",
  site: "Standard",
  listing: "TWO_HEADED_GIANT",
  line: undefined,
};
const gone: Finding = {
  kind: "listing-gone",
  rcqId: "nevermore-books-2027-01-16",
  eventId: 12347297,
  status: undefined,
};
const cancelled: Finding = { ...gone, rcqId: "nevermore-books-2027-02-20", status: "Cancelled" };
const lacking: Finding = {
  kind: "rcq-lacking",
  eventId: 12500005,
  listingName: "RCQ | 2026-27 Round 3 Wizard's Asylum",
  storeName: "Wizard's Asylum",
  locatorFormat: "SEALED_DECK",
  round: "round-3",
  rcq: {
    id: "wizards-asylum-2027-02-06",
    date: "2027-02-06",
    startTime: "11:00",
    venue: "wizards-asylum",
    format: "Limited",
    fee: 45,
  },
  venue: {
    id: "wizards-asylum",
    name: "Wizard's Asylum",
    city: "Norman",
    state: "OK",
    address: "749 Asp Ave, Norman, OK, 73069, US",
    timezone: undefined,
    locatorStoreId: 30001,
  },
};
const outside: Finding = {
  kind: "outside-rounds",
  eventId: 12500010,
  listingName: "RCQ | 2026-27 Round 4 at Nevermore",
  storeName: "Nevermore Books",
  locatorFormat: "COMMANDER",
  rcq: {
    id: "nevermore-books-2027-03-20",
    date: "2027-03-20",
    startTime: "12:00",
    venue: "nevermore-books",
    format: undefined,
    fee: undefined,
  },
  venue: undefined,
};
const probable: Finding = {
  kind: "probable-match",
  rcqId: "mithril-adventures-2027-03-06",
  venueId: "mithril-adventures",
  eventId: 12500011,
  storeId: 30004,
  storeName: "Mithril Adventures LLC",
  storeAddress: "215 W 7th St, Okmulgee, OK, 74447, US",
};
const ambiguous: Finding = {
  kind: "ambiguous",
  rcqId: "5oz-knights-2027-02-07",
  eventIds: [12500013, 12500014],
};

const everyKind = [
  found,
  feeDiffers,
  timeLacking,
  oddFormat,
  gone,
  cancelled,
  lacking,
  outside,
  probable,
  ambiguous,
];

describe("renderFindingsIssue", () => {
  it("titles the issue with the run date and the count", () => {
    expect(renderFindingsIssue([found], "2026-12-14").title).toBe(
      "Locator check 2026-12-14: 1 finding",
    );
    expect(renderFindingsIssue(everyKind, "2026-12-14").title).toBe(
      "Locator check 2026-12-14: 10 findings",
    );
  });

  it("gives each finding under its heading, with the lines to paste", () => {
    expect(renderFindingsIssue(everyKind, "2026-12-14").body).toBe(
      [
        "The Locator check on 2026-12-14 compared the Wizards event locator's RCQ Listings with `src/features/schedule/schedule-data.ts`. It changed nothing.",
        "",
        "## Listing found",
        "",
        "An RCQ without a link now has a Listing. Add the line to the RCQ.",
        "",
        "- `5oz-knights-2027-01-10` is event 12500001:",
        "  ```ts",
        '  link: locatorLink("5oz-knights", 12500001),',
        "  ```",
        "",
        "## Difference",
        "",
        "An RCQ differs from its Listing, or lacks a start time or fee the Listing has.",
        "",
        "- `mana-refuge-2027-01-16` fee: the site has `$25`, the Listing (event 12400522) has `$30.50`:",
        "  ```ts",
        "  fee: 30.5,",
        "  ```",
        "- `mithril-adventures-2027-03-06` startTime: the site has none, the Listing (event 12500003) has `13:00`:",
        "  ```ts",
        '  startTime: "13:00",',
        "  ```",
        "- `mana-refuge-2027-01-16` format: the site has `Standard`, the Listing (event 12400522) has `TWO_HEADED_GIANT`. The site has no such format, so there is no line to paste.",
        "",
        "## Listing gone",
        "",
        "An RCQ links to a Listing that the locator no longer shows as scheduled.",
        "",
        "- `nevermore-books-2027-01-16`: event 12347297 is not in the search results.",
        "- `nevermore-books-2027-02-20`: event 12347297 has the status `Cancelled`.",
        "",
        "## RCQ the site lacks",
        "",
        "A Listing from an Oklahoma store, or from a venue on the site, that matches no RCQ.",
        "",
        "- `RCQ | 2026-27 Round 3 Wizard's Asylum` at `Wizard's Asylum` on Sat, Feb 6, 2027 (event 12500005, format `SEALED_DECK`). The site does not have the store; add it to `venues`:",
        "  ```ts",
        "  {",
        '    id: "wizards-asylum",',
        '    name: "Wizard\'s Asylum",',
        '    city: "Norman",',
        '    state: "OK",',
        '    address: "749 Asp Ave, Norman, OK, 73069, US",',
        "    locatorStoreId: 30001,",
        "  },",
        "  ```",
        "  Then add to `rcqs`:",
        "  ```ts",
        "  {",
        '    id: "wizards-asylum-2027-02-06",',
        '    round: "round-3",',
        '    date: "2027-02-06",',
        '    startTime: "11:00",',
        '    venue: "wizards-asylum",',
        '    format: "Limited",',
        "    fee: 45,",
        '    link: locatorLink("wizards-asylum", 12500005),',
        "  },",
        "  ```",
        "",
        "## Outside the listed Rounds",
        "",
        "The same, dated in no Round the data holds. Add the Round first.",
        "",
        "- `RCQ | 2026-27 Round 4 at Nevermore` at `Nevermore Books` on Sat, Mar 20, 2027 (event 12500010, format `COMMANDER`). Add to `rcqs`:",
        "  ```ts",
        "  {",
        '    id: "nevermore-books-2027-03-20",',
        "    // round: no Round in the data covers 2027-03-20",
        '    date: "2027-03-20",',
        '    startTime: "12:00",',
        '    venue: "nevermore-books",',
        "    // format: the site has no format for the locator's COMMANDER",
        '    link: locatorLink("nevermore-books", 12500010),',
        "  },",
        "  ```",
        "",
        "## Probable match",
        "",
        "An Oklahoma store lists an RCQ in the city, on the date, of an RCQ whose venue has no `locatorStoreId`. If it is the venue's store, add the line to the venue.",
        "",
        "- `mithril-adventures-2027-03-06`: event 12500011 at `Mithril Adventures LLC` (`215 W 7th St, Okmulgee, OK, 74447, US`). For venue `mithril-adventures`:",
        "  ```ts",
        "  locatorStoreId: 30004,",
        "  ```",
        "",
        "## Ambiguous",
        "",
        "More than one Listing could be the RCQ's, so none was matched.",
        "",
        "- `5oz-knights-2027-02-07`: events 12500013 and 12500014.",
        "",
        "---",
        "",
        "These lines are the Wizards event locator's claims, not confirmed facts. Confirm each one as `docs/development/adding-events.md` requires before using it. `invites` is never drafted.",
        "",
        `<!-- locator-check-fingerprint: ${fingerprintOf(everyKind)} -->`,
        "",
      ].join("\n"),
    );
  });

  it("leaves out the headings that have no finding", () => {
    const { body } = renderFindingsIssue([gone], "2026-12-14");
    expect(body.match(/^## .+$/gm)).toEqual(["## Listing gone"]);
  });

  it("writes a non-Central venue's timezone into its draft", () => {
    if (lacking.kind !== "rcq-lacking" || lacking.venue === undefined) throw new Error("no venue");
    const mountain = { ...lacking, venue: { ...lacking.venue, timezone: "America/Denver" } };
    expect(renderFindingsIssue([mountain], "2026-12-14").body).toContain(
      '    timezone: "America/Denver",\n    locatorStoreId: 30001,',
    );
  });

  it("keeps text the locator wrote from being read as markdown or closing a code block", () => {
    if (lacking.kind !== "rcq-lacking" || lacking.venue === undefined) throw new Error("no venue");
    const hostile = "```\n@loganhuskins <img src=x> [x](http://x)";
    const { body } = renderFindingsIssue(
      [
        {
          ...lacking,
          listingName: hostile,
          storeName: hostile,
          locatorFormat: hostile,
          venue: { ...lacking.venue, name: hostile, address: hostile },
        },
        { ...cancelled, status: hostile },
      ],
      "2026-12-14",
    );
    // Every code block the body opens, it closes itself: fences come in pairs at line starts.
    expect(body.match(/^ {2}```/gm)).toHaveLength(4);
    expect(body).not.toContain("```\n@");
    expect(body).toContain("`''' @loganhuskins <img src=x> [x](http://x)`");
    expect(body).toContain(`name: "''' @loganhuskins <img src=x> [x](http://x)",`);
  });
});

describe("fingerprintOf", () => {
  it("is the same for the same findings in another order", () => {
    expect(fingerprintOf(everyKind)).toBe(fingerprintOf(everyKind.toReversed()));
    expect(fingerprintOf(everyKind)).toMatch(/^[0-9a-f]{16}$/);
  });

  it("differs when any finding changes, is added or is removed", () => {
    const base = fingerprintOf(everyKind);
    expect(fingerprintOf(everyKind.slice(1))).not.toBe(base);
    expect(fingerprintOf([...everyKind, { ...gone, eventId: 1 }])).not.toBe(base);
    for (const [index, finding] of everyKind.entries()) {
      const other: Finding =
        finding.kind === "ambiguous" ? { ...finding, eventIds: [99] } : { ...finding, eventId: 99 };
      const changed = everyKind.with(index, other);
      expect(fingerprintOf(changed)).not.toBe(base);
    }
    expect(fingerprintOf([feeDiffers])).not.toBe(
      fingerprintOf([{ ...feeDiffers, listing: "$31" }]),
    );
  });

  it("is read back from an issue body, and from nothing else", () => {
    const { body } = renderFindingsIssue(everyKind, "2026-12-14");
    expect(fingerprintIn(body)).toBe(fingerprintOf(everyKind));
    expect(fingerprintIn("An issue someone wrote by hand")).toBeUndefined();
  });
});

describe("renderFailureIssue", () => {
  it("names the cause and links the run", () => {
    const issue = renderFailureIssue(
      "Tulsa: the search answered 503",
      "https://github.com/o/r/actions/runs/1",
      "2026-12-14",
    );
    expect(issue.title).toBe("Locator check is failing (2026-12-14)");
    expect(issue.body).toContain("```\nTulsa: the search answered 503\n```");
    expect(issue.body).toContain("Run: https://github.com/o/r/actions/runs/1");
  });

  it("says so when there is no run to link, and cannot have its code block closed by the cause", () => {
    const issue = renderFailureIssue("```\n@someone", undefined, "2026-12-14");
    expect(issue.body).toContain("```\n'''\n@someone\n```");
    expect(issue.body).toContain("Run: not run in GitHub Actions");
  });
});

/** The body of the findings issue an earlier run opened. */
const body = (findings: readonly Finding[]) => renderFindingsIssue(findings, "2026-12-07").body;

describe("planIssues", () => {
  const none = { findings: [], failures: [] };
  const findings = { kind: "findings", fingerprint: fingerprintOf([found]) } as const;

  it("creates a findings issue when none is open", () => {
    expect(planIssues(findings, none)).toEqual({ create: "findings", close: [] });
  });

  it("does nothing when the open issue has the same findings", () => {
    const open = { findings: [{ number: 40, body: body([found]) }], failures: [] };
    expect(planIssues(findings, open)).toEqual({ create: undefined, close: [] });
  });

  it("supersedes an open issue that has other findings, or no fingerprint", () => {
    const open = {
      findings: [
        { number: 40, body: body([found, gone]) },
        { number: 41, body: "edited by hand" },
      ],
      failures: [],
    };
    expect(planIssues(findings, open)).toEqual({
      create: "findings",
      close: [
        { number: 40, why: "superseded" },
        { number: 41, why: "superseded" },
      ],
    });
  });

  it("closes the open findings issue as resolved when there are no findings, and creates nothing", () => {
    const open = { findings: [{ number: 40, body: body([found]) }], failures: [] };
    expect(planIssues({ kind: "no-findings" }, open)).toEqual({
      create: undefined,
      close: [{ number: 40, why: "resolved" }],
    });
    expect(planIssues({ kind: "no-findings" }, none)).toEqual({ create: undefined, close: [] });
  });

  it("opens a failure issue for a failed run, replacing the previous one and leaving findings issues", () => {
    const open = { findings: [{ number: 40, body: body([found]) }], failures: [{ number: 42 }] };
    expect(planIssues({ kind: "failed" }, open)).toEqual({
      create: "failure",
      close: [{ number: 42, why: "failed-again" }],
    });
  });

  it("closes the open failure issue once a run succeeds, with or without findings", () => {
    const open = { findings: [{ number: 40, body: body([found]) }], failures: [{ number: 42 }] };
    expect(planIssues(findings, open)).toEqual({
      create: undefined,
      close: [{ number: 42, why: "recovered" }],
    });
    expect(planIssues({ kind: "no-findings" }, open)).toEqual({
      create: undefined,
      close: [
        { number: 42, why: "recovered" },
        { number: 40, why: "resolved" },
      ],
    });
  });
});
