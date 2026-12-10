import { parseScheduleData, type ScheduleEntries } from "../schedule/schedule-schema.ts";

/** A locator link as `locatorLink` in schedule-data.ts writes it. */
export function locatorLinkTo(eventId: number): string {
  return `https://locator.wizards.com/search?searchType=magic-events&query=Tulsa%2C+OK&distance=10&eventId=${eventId}&page=1`;
}

const melee = "https://melee.gg/Tournament/View/";

const venues = [
  { id: "5oz-knights", name: "5oz Knights", city: "Hinton", locatorStoreId: 15655 },
  { id: "2d6-games", name: "2d6 Games", city: "Tulsa", locatorStoreId: 17825 },
  { id: "dz-comics", name: "DZ Comics", city: "Moore" },
  { id: "mana-refuge", name: "The Mana Refuge", city: "Lawton", locatorStoreId: 23469 },
  { id: "nevermore-books", name: "Nevermore Books", city: "Grove", locatorStoreId: 23472 },
  { id: "oinkers-island", name: "Oinkers Island", city: "Broken Arrow", locatorStoreId: 14563 },
  { id: "game-hq", name: "Game HQ", city: "Oklahoma City" },
  { id: "mithril-adventures", name: "Mithril Adventures", city: "Okmulgee" },
].map((venue) => ({ ...venue, state: "OK", address: `1 Main St, ${venue.city}, OK` }));

type Row = readonly [
  venue: string,
  date: string,
  startTime: string | undefined,
  format: string,
  fee: number | undefined,
  link: string | undefined,
];

const rows: readonly Row[] = [
  ["2d6-games", "2026-12-12", "10:30", "Standard", 28, locatorLinkTo(12427391)],
  ["5oz-knights", "2026-12-13", "13:00", "Standard", 25, locatorLinkTo(12464394)],
  ["oinkers-island", "2026-12-13", "10:00", "Limited", 60, locatorLinkTo(12410186)],
  ["mana-refuge", "2026-12-19", "13:00", "Standard", 25, locatorLinkTo(12400163)],
  ["nevermore-books", "2026-12-19", "12:00", "Standard", 15, locatorLinkTo(12321951)],
  ["game-hq", "2027-01-09", "12:00", "Standard", 25, `${melee}517789`],
  ["5oz-knights", "2027-01-10", "13:00", "Standard", 25, undefined],
  ["2d6-games", "2027-01-16", "10:30", "Standard", undefined, undefined],
  ["mana-refuge", "2027-01-16", "13:00", "Standard", 25, locatorLinkTo(12400522)],
  ["nevermore-books", "2027-01-16", "12:00", "Standard", 15, locatorLinkTo(12347297)],
  ["oinkers-island", "2027-01-17", "11:00", "Standard", undefined, locatorLinkTo(12410198)],
  ["game-hq", "2027-01-30", "15:00", "Limited", 50, `${melee}517823`],
  ["oinkers-island", "2027-01-31", "10:00", "Limited", 60, locatorLinkTo(12410187)],
  ["5oz-knights", "2027-02-07", "13:00", "Standard", 25, undefined],
  ["2d6-games", "2027-02-13", "10:30", "Standard", undefined, undefined],
  ["mana-refuge", "2027-02-20", "12:00", "Limited", 50, locatorLinkTo(12400555)],
  ["nevermore-books", "2027-02-20", "12:00", "Standard", 15, locatorLinkTo(12347439)],
  ["game-hq", "2027-02-21", "12:00", "Standard", 25, `${melee}517834`],
  ["mithril-adventures", "2027-03-06", undefined, "Standard", undefined, undefined],
];

/** What `venues` and `rcqs` in the raw schedule may be changed to for one test. */
type Changes = {
  /** Fields to set on a venue, by venue id. */
  readonly venues?: Readonly<Record<string, object>>;
  /** Fields to set on an RCQ, by RCQ id. */
  readonly rcqs?: Readonly<Record<string, object>>;
};

/**
 * The RCQs and venues of schedule-data.ts as they stood on 2026-12-09, when the responses in
 * fixtures/2026-12-09 were recorded, so adding a real RCQ changes no Locator check test.
 * `roundEnds` lengthens Round 3 for a test that needs a later RCQ.
 */
export function scheduleOn20261209(
  changes: Changes = {},
  roundEnds = "2027-03-07",
): ScheduleEntries {
  const result = parseScheduleData({
    rounds: [
      {
        id: "round-3",
        label: "2026–27 · Round 3",
        startDate: "2026-12-12",
        endDate: roundEnds,
        feeds: [],
      },
    ],
    rcs: [],
    spotlights: [],
    venues: venues.map((venue) => ({ ...venue, ...changes.venues?.[venue.id] })),
    rcqs: rows.map(([venue, date, startTime, format, fee, link]) => {
      const id = `${venue}-${date}`;
      return {
        id,
        round: "round-3",
        date,
        venue,
        format,
        ...(startTime === undefined ? {} : { startTime }),
        ...(fee === undefined ? {} : { fee }),
        ...(link === undefined ? {} : { link }),
        ...changes.rcqs?.[id],
      };
    }),
  });
  if (!result.ok) throw new Error(result.message);
  return result.entries;
}
