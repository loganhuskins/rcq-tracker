import { z } from "zod";

/** The timezone an RCQ uses unless its entry names another, and the one Rounds and National events are dated in. */
export const defaultTimeZone = "America/Chicago";

const formats = ["Standard", "Pioneer", "Modern", "Limited", "Team Limited"] as const;

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be a date like 2026-12-12")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, "is not a real calendar date");

const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "must be a time like 13:00");

const timeZone = z.string().refine((value) => {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: value }).resolvedOptions().timeZone !== "";
  } catch {
    return false;
  }
}, "is not an IANA timezone");

const roundSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    startDate: isoDate,
    endDate: isoDate,
    /** Ids of the RCs this Round's Invites are for. */
    feeds: z.array(z.string().min(1)),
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

const rcqSchema = z
  .object({
    id: z.string().min(1),
    round: z.string().min(1),
    date: isoDate,
    startTime: clockTime,
    endTime: clockTime.optional(),
    timezone: timeZone.default(defaultTimeZone),
    venue: z.string().min(1),
    city: z.string().min(1),
    state: z.string().min(1),
    address: z.string().min(1),
    format: z.enum(formats),
    fee: z.number().nonnegative().optional(),
    /** 1, or 2 only when confirmed. */
    invites: z.union([z.literal(1), z.literal(2)]),
    link: z.url().optional(),
  })
  .superRefine((rcq, context) => {
    if (rcq.endTime !== undefined && rcq.endTime <= rcq.startTime) {
      context.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "must be after startTime",
      });
    }
  });

/** An RC or a Spotlight. A Spotlight's name is its `subtitle`. */
const nationalEventSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    subtitle: z.string().min(1).optional(),
    venue: z.string().min(1).optional(),
    format: z.enum(formats).optional(),
    firstDay: isoDate,
    lastDay: isoDate,
    link: z.url().optional(),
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
export type Rcq = z.infer<typeof rcqSchema>;
export type NationalEvent = z.infer<typeof nationalEventSchema>;

export type ScheduleData = {
  readonly rounds: readonly Round[];
  readonly rcs: readonly NationalEvent[];
  readonly spotlights: readonly NationalEvent[];
  readonly rcqs: readonly Rcq[];
};

type ParseResult =
  | { readonly ok: true; readonly data: ScheduleData }
  | { readonly ok: false; readonly message: string };

const rawScheduleSchema = z.object({
  rounds: z.array(z.unknown()),
  rcs: z.array(z.unknown()),
  spotlights: z.array(z.unknown()),
  rcqs: z.array(z.unknown()),
});

const idOnly = z.object({ id: z.string() });

function entryName(kind: string, raw: unknown, index: number): string {
  const found = idOnly.safeParse(raw);
  return found.success ? `${kind} "${found.data.id}"` : `${kind} #${index}`;
}

/** Parse every entry of one list; collect messages naming the bad entries. */
function parseEntries<Output>(
  kind: string,
  entries: readonly unknown[],
  schema: z.ZodType<Output>,
): { readonly values: Output[]; readonly problems: string[] } {
  const values: Output[] = [];
  const problems: string[] = [];
  entries.forEach((raw, index) => {
    const parsed = schema.safeParse(raw);
    if (parsed.success) {
      values.push(parsed.data);
      return;
    }
    for (const issue of parsed.error.issues) {
      problems.push(`${entryName(kind, raw, index)}: ${issue.path.join(".")} ${issue.message}`);
    }
  });
  return { values, problems };
}

function crossReferenceProblems(data: ScheduleData): string[] {
  const roundIds = new Set(data.rounds.map((round) => round.id));
  const rcIds = new Set(data.rcs.map((event) => event.id));
  const problems: string[] = [];
  for (const rcq of data.rcqs) {
    if (!roundIds.has(rcq.round)) {
      problems.push(`rcq "${rcq.id}": round "${rcq.round}" does not exist`);
    }
  }
  for (const round of data.rounds) {
    for (const feed of round.feeds) {
      if (!rcIds.has(feed)) {
        problems.push(`round "${round.id}": feeds "${feed}", which is not a listed RC`);
      }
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
  const rcqs = parseEntries("rcq", shape.data.rcqs, rcqSchema);
  const data: ScheduleData = {
    rounds: rounds.values,
    rcs: rcs.values,
    spotlights: spotlights.values,
    rcqs: rcqs.values,
  };
  const problems = [
    ...rounds.problems,
    ...rcs.problems,
    ...spotlights.problems,
    ...rcqs.problems,
    ...crossReferenceProblems(data),
  ];
  return problems.length === 0 ? { ok: true, data } : { ok: false, message: problems.join("\n") };
}
