import { z } from "zod";
import { defaultTimeZone } from "./local-time";

const formats = ["Standard", "Pioneer", "Modern", "Limited", "Team Limited"] as const;

const isoDate = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}, "must be a real calendar date like 2026-12-12");

const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "must be a time like 13:00");

/** Only the canonical IANA name: `america/chicago`, `US/Central` and `EST` resolve to another name. */
const timeZone = z.string().refine((value) => {
  try {
    return (
      new Intl.DateTimeFormat("en-US", { timeZone: value }).resolvedOptions().timeZone === value
    );
  } catch {
    return false;
  }
}, "must be a canonical IANA timezone like America/Chicago");

const text = z.string().trim().min(1, "must not be empty");
/** An id becomes part of a calendar UID, so it is a slug: lowercase words joined by single hyphens. */
const entryId = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be a lowercase slug: words joined by single hyphens");
/** Printable ASCII only: a link goes into a calendar file as written, so it must be percent-encoded already. */
const webLink = z
  .string()
  // Checked before the URL parse, which silently drops tabs and newlines from what it returns.
  .regex(/^[\x21-\x7e]+$/, "must be percent-encoded: no spaces or non-ASCII characters")
  .pipe(z.url({ protocol: /^https?$/ }));
const fee = z
  .number()
  .nonnegative()
  .refine((value) => Math.round(value * 100) / 100 === value, "must have at most two decimals");

const roundSchema = z
  .strictObject({
    id: entryId,
    label: text,
    startDate: isoDate,
    endDate: isoDate,
    /** Ids of the RCs this Round's Invites are for. */
    feeds: z.array(text),
  })
  .superRefine((round, context) => {
    if (round.endDate < round.startDate) {
      context.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "must not be before startDate",
      });
    }
  });

const venueSchema = z.strictObject({
  id: entryId,
  name: text,
  city: text,
  state: text,
  address: text,
  timezone: timeZone.default(defaultTimeZone),
  /** A Premium store: only as the store's Wizards event locator record or the owner states it. */
  premium: z.boolean().default(false),
});

/** When an RCQ starts, in the venue's local time: announced (with an end when known), or Time TBA. */
type RcqTime =
  | { readonly kind: "announced"; readonly start: string; readonly end?: string }
  | { readonly kind: "tba" };

function rcqTime(startTime: string | undefined, endTime: string | undefined): RcqTime {
  if (startTime === undefined) return { kind: "tba" };
  return endTime === undefined
    ? { kind: "announced", start: startTime }
    : { kind: "announced", start: startTime, end: endTime };
}

/** An RCQ as the data file lists it: its venue is a venue id, and the venue's details are not repeated. */
const listedRcqSchema = z
  .strictObject({
    id: entryId,
    round: text,
    date: isoDate,
    /** Left out while the start time is not announced (Time TBA). */
    startTime: clockTime.optional(),
    endTime: clockTime.optional(),
    /** The date is not final (Date not final); left out once it is. */
    tentative: z
      .literal(true, { error: "must be true, or left out when the date is final" })
      .optional(),
    /** The id of a listed venue. */
    venue: entryId,
    format: z.enum(formats),
    fee: fee.optional(),
    link: webLink.optional(),
    // Never valid here; named so the message says where the fact goes instead.
    premium: z.never({ error: "belongs on the venue, not the RCQ" }).optional(),
    invites: z.never({ error: "is no longer recorded; mark the venue premium instead" }).optional(),
  })
  .superRefine((rcq, context) => {
    if (rcq.endTime === undefined) return;
    if (rcq.startTime === undefined) {
      context.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "needs a startTime; leave both out until the start time is announced",
      });
    } else if (rcq.endTime <= rcq.startTime) {
      context.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "must be after startTime",
      });
    }
  })
  .transform(({ startTime, endTime, premium: _premium, invites: _invites, ...rest }) => ({
    ...rest,
    time: rcqTime(startTime, endTime),
  }));

/** An RC or a Spotlight. A Spotlight's name is its `subtitle`. */
const nationalEventSchema = z
  .strictObject({
    id: entryId,
    title: text,
    subtitle: text.optional(),
    venue: text.optional(),
    format: z.enum(formats).optional(),
    firstDay: isoDate,
    lastDay: isoDate,
    link: webLink.optional(),
  })
  .superRefine((event, context) => {
    if (event.lastDay < event.firstDay) {
      context.addIssue({
        code: "custom",
        path: ["lastDay"],
        message: "must not be before firstDay",
      });
    }
  });

export type Round = z.infer<typeof roundSchema>;
type Venue = z.infer<typeof venueSchema>;
/** An RCQ as listed, with its start and end folded into `time`. */
type ListedRcq = z.infer<typeof listedRcqSchema>;
/** An RCQ with its venue filled in: `venue` is the venue's name; `premium` marks a Premium store. */
export type Rcq = ListedRcq & Pick<Venue, "city" | "state" | "address" | "timezone" | "premium">;
export type NationalEvent = z.infer<typeof nationalEventSchema>;

export type Schedule = {
  readonly rounds: readonly Round[];
  readonly rcs: readonly NationalEvent[];
  readonly spotlights: readonly NationalEvent[];
  readonly rcqs: readonly Rcq[];
};

type ParseResult =
  | { readonly ok: true; readonly data: Schedule }
  | { readonly ok: false; readonly message: string };

const rawScheduleSchema = z.object({
  rounds: z.array(z.unknown()),
  rcs: z.array(z.unknown()),
  spotlights: z.array(z.unknown()),
  venues: z.array(z.unknown()),
  rcqs: z.array(z.unknown()),
});

const idOnly = z.object({ id: z.string() });

function entryName(kind: string, raw: unknown, index: number): string {
  const found = idOnly.safeParse(raw);
  return found.success ? `${kind} "${found.data.id}"` : `${kind} #${index}`;
}

type ParsedEntries<Output> = {
  readonly values: Output[];
  readonly problems: string[];
  /** Ids of entries that failed, so references to them are not reported a second time. */
  readonly invalidIds: Set<string>;
};

/** Parse every entry of one list; collect messages naming the bad entries. */
function parseEntries<Output>(
  kind: string,
  entries: readonly unknown[],
  schema: z.ZodType<Output>,
): ParsedEntries<Output> {
  const result: ParsedEntries<Output> = { values: [], problems: [], invalidIds: new Set() };
  entries.forEach((raw, index) => {
    const parsed = schema.safeParse(raw);
    if (parsed.success) {
      result.values.push(parsed.data);
      return;
    }
    const found = idOnly.safeParse(raw);
    if (found.success) result.invalidIds.add(found.data.id);
    for (const issue of parsed.error.issues) {
      const field = issue.path.length === 0 ? "" : `${issue.path.join(".")} `;
      result.problems.push(`${entryName(kind, raw, index)}: ${field}${issue.message}`);
    }
  });
  return result;
}

/** The schedule before venues are filled in, so an RCQ with a bad venue is still checked. */
type Listing = Omit<Schedule, "rcqs"> & { readonly rcqs: readonly ListedRcq[] };

function duplicateIdProblems(data: Listing): string[] {
  const problems: string[] = [];
  const roundIds = new Set<string>();
  for (const round of data.rounds) {
    if (roundIds.has(round.id)) problems.push(`round "${round.id}": id is used by another round`);
    roundIds.add(round.id);
  }
  const owners = new Map<string, string>();
  const listed = [
    ...data.rcs.map((event) => ({ kind: "rc", id: event.id })),
    ...data.spotlights.map((event) => ({ kind: "spotlight", id: event.id })),
    ...data.rcqs.map((rcq) => ({ kind: "rcq", id: rcq.id })),
  ];
  for (const { kind, id } of listed) {
    const owner = owners.get(id);
    if (owner === undefined) {
      owners.set(id, kind);
    } else {
      problems.push(`${kind} "${id}": id is already used by ${owner} "${id}"`);
    }
  }
  return problems;
}

type ResolvedRcqs = { readonly rcqs: Rcq[]; readonly problems: string[] };

/** Fill in each RCQ's venue; an RCQ naming a venue that is not listed is a problem. */
function resolveVenues(
  listed: readonly ListedRcq[],
  venues: readonly Venue[],
  invalidVenueIds: Set<string>,
): ResolvedRcqs {
  const resolved: ResolvedRcqs = { rcqs: [], problems: [] };
  const seen = new Set<string>();
  for (const venue of venues) {
    if (seen.has(venue.id)) {
      resolved.problems.push(`venue "${venue.id}": id is used by another venue`);
    }
    seen.add(venue.id);
  }
  for (const rcq of listed) {
    const venue = venues.find((candidate) => candidate.id === rcq.venue);
    if (venue !== undefined) {
      const { city, state, address, timezone, premium } = venue;
      resolved.rcqs.push({ ...rcq, venue: venue.name, city, state, address, timezone, premium });
    } else if (!invalidVenueIds.has(rcq.venue)) {
      resolved.problems.push(`rcq "${rcq.id}": venue "${rcq.venue}" is not a listed venue`);
    }
  }
  return resolved;
}

function rcqRoundProblems(data: Listing, invalidRoundIds: Set<string>): string[] {
  const problems: string[] = [];
  for (const rcq of data.rcqs) {
    const round = data.rounds.find((candidate) => candidate.id === rcq.round);
    if (round === undefined) {
      if (!invalidRoundIds.has(rcq.round)) {
        problems.push(`rcq "${rcq.id}": round "${rcq.round}" does not exist`);
      }
    } else if (rcq.date < round.startDate || rcq.date > round.endDate) {
      problems.push(
        `rcq "${rcq.id}": date ${rcq.date} is outside round "${round.id}" (${round.startDate} to ${round.endDate})`,
      );
    }
  }
  return problems;
}

function feedProblems(data: Schedule, invalidRcIds: Set<string>): string[] {
  const rcIds = new Set(data.rcs.map((event) => event.id));
  const fedBy = new Map<string, string[]>();
  const problems: string[] = [];
  for (const round of data.rounds) {
    for (const feed of new Set(round.feeds)) {
      fedBy.set(feed, [...(fedBy.get(feed) ?? []), round.id]);
      if (!rcIds.has(feed) && !invalidRcIds.has(feed)) {
        problems.push(`round "${round.id}": feeds "${feed}", which is not a listed RC`);
      }
    }
  }
  for (const [rcId, roundIds] of fedBy) {
    if (roundIds.length > 1 && rcIds.has(rcId)) {
      problems.push(`rc "${rcId}": fed by more than one round (${roundIds.join(", ")})`);
    }
  }
  return problems;
}

/** Validate untrusted schedule data; a failure names each bad entry. */
export function parseScheduleData(raw: unknown): ParseResult {
  const shape = rawScheduleSchema.safeParse(raw);
  if (!shape.success) {
    return { ok: false, message: `schedule data has the wrong shape: ${shape.error.message}` };
  }
  const rounds = parseEntries("round", shape.data.rounds, roundSchema);
  const rcs = parseEntries("rc", shape.data.rcs, nationalEventSchema);
  const spotlights = parseEntries("spotlight", shape.data.spotlights, nationalEventSchema);
  const venues = parseEntries("venue", shape.data.venues, venueSchema);
  const rcqs = parseEntries("rcq", shape.data.rcqs, listedRcqSchema);
  const resolved = resolveVenues(rcqs.values, venues.values, venues.invalidIds);
  const data: Schedule = {
    rounds: rounds.values,
    rcs: rcs.values,
    spotlights: spotlights.values,
    rcqs: resolved.rcqs,
  };
  const listing: Listing = { ...data, rcqs: rcqs.values };
  const problems = [
    ...rounds.problems,
    ...rcs.problems,
    ...spotlights.problems,
    ...venues.problems,
    ...rcqs.problems,
    ...resolved.problems,
    ...duplicateIdProblems(listing),
    ...rcqRoundProblems(listing, rounds.invalidIds),
    ...feedProblems(data, rcs.invalidIds),
  ];
  return problems.length === 0 ? { ok: true, data } : { ok: false, message: problems.join("\n") };
}
