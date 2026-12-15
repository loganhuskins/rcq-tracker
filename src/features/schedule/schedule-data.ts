import { parseScheduleData, type Schedule, type ScheduleEntries } from "./schedule-schema.ts";

const scgCon = "https://scgcon.starcitygames.com/event/";
const spotlightLink = "https://magic.gg/spotlight";

// Each venue once, by id. Address from the store's own site or its Wizards event locator listing.
// `locatorStoreId` is the store's `organizationId` on the locator. Sources: the Dec 9 API
// read (issue #33) and the Dec 15 locator report for DZ Comics and Mithril Adventures (issue #35).
// A venue with no RCQ listed below has hosted or scheduled one (issue #13).
const venues = [
  {
    id: "5oz-knights",
    name: "5oz Knights",
    city: "Hinton",
    state: "OK",
    address: "121 W. Main St., Hinton, OK 73047",
    locatorStoreId: 15655,
  },
  {
    id: "2d6-games",
    name: "2d6 Games",
    city: "Tulsa",
    state: "OK",
    address: "6939 E 71st St, Tulsa, OK 74133",
    locatorStoreId: 17825,
  },
  {
    id: "dz-comics",
    name: "DZ Arena",
    city: "Moore",
    state: "OK",
    address: "700 City Avenue, Moore, OK 73160",
    locatorStoreId: 6009,
  },
  {
    id: "mana-refuge",
    name: "The Mana Refuge",
    city: "Lawton",
    state: "OK",
    address: "1421 NW Great Plains Blvd, Lawton, OK 73505",
    locatorStoreId: 23469,
  },
  {
    id: "nevermore-books",
    name: "Nevermore Books",
    city: "Grove",
    state: "OK",
    address: "6 E 3rd St, Grove, OK 74344",
    locatorStoreId: 23472,
  },
  {
    id: "oinkers-island",
    name: "Oinkers Island",
    city: "Broken Arrow",
    state: "OK",
    address: "745 N Aspen Ave, Broken Arrow, OK 74012",
    locatorStoreId: 14563,
  },
  // Game HQ's and Mithril Adventures' addresses from the owner, 2026-12-09 (issue #25).
  {
    id: "game-hq",
    name: "Game HQ",
    city: "Oklahoma City",
    state: "OK",
    address: "9118 S Western Ave, Suite B, Oklahoma City, OK 73139",
  },
  {
    id: "mithril-adventures",
    name: "Mithril Adventures",
    city: "Okmulgee",
    state: "OK",
    address: "215 W 7th St, Okmulgee, OK 74447",
    locatorStoreId: 16691,
  },
];

/**
 * An RCQ's listing on the Wizards event locator, which opens it in the search around its venue.
 * The event id comes from the locator's API; see docs/development/adding-events.md.
 */
function locatorLink(venueId: string, eventId: number): string {
  const venue = venues.find((listed) => listed.id === venueId);
  if (venue === undefined) throw new Error(`locatorLink: "${venueId}" is not a listed venue`);
  const query = encodeURIComponent(venue.address).replaceAll("%20", "+");
  return `https://locator.wizards.com/search?searchType=magic-events&query=${query}&distance=10&eventId=${eventId}&page=1`;
}

/**
 * Verified 2026-12-08 (see the spec, issue #1). RC and Spotlight dates are convention ranges; an
 * RC or Spotlight with no format, name or venue here has none published.
 */
const rawSchedule = {
  rounds: [
    {
      id: "round-2",
      label: "2026–27 · Round 2",
      startDate: "2026-08-15",
      endDate: "2026-11-29",
      feeds: ["st-louis", "san-diego"],
    },
    {
      id: "round-3",
      label: "2026–27 · Round 3",
      startDate: "2026-12-12",
      endDate: "2027-03-07",
      feeds: ["louisville", "richmond"],
    },
  ],
  rcs: [
    {
      id: "st-louis",
      title: "St. Louis, MO",
      venue: "America's Center Convention Complex",
      format: "Standard",
      firstDay: "2027-01-22",
      lastDay: "2027-01-24",
      link: `${scgCon}scg-con-st-louis-2027/`,
    },
    {
      id: "san-diego",
      title: "San Diego, CA",
      venue: "San Diego Convention Center",
      format: "Standard",
      firstDay: "2027-02-05",
      lastDay: "2027-02-07",
      link: `${scgCon}scg-con-san-diego-2027/`,
    },
    {
      id: "louisville",
      title: "Louisville, KY",
      venue: "Kentucky International Convention Center",
      format: "Pioneer",
      firstDay: "2027-04-16",
      lastDay: "2027-04-18",
      link: `${scgCon}scg-con-louisville/`,
    },
    {
      id: "richmond",
      title: "Richmond, VA",
      venue: "Greater Richmond Convention Center",
      format: "Pioneer",
      firstDay: "2027-05-21",
      lastDay: "2027-05-23",
      link: `${scgCon}scg-con-richmond-2027/`,
    },
    {
      id: "atlanta",
      title: "Atlanta, GA",
      venue: "Georgia World Congress Center",
      format: "Modern",
      firstDay: "2027-09-10",
      lastDay: "2027-09-12",
      link: `${scgCon}scg-con-atlanta-2027/`,
    },
    {
      id: "milwaukee",
      title: "Milwaukee, WI",
      venue: "Baird Center",
      format: "Modern",
      firstDay: "2027-10-01",
      lastDay: "2027-10-03",
      link: `${scgCon}scg-con-milwaukee-2027/`,
    },
    {
      id: "pittsburgh",
      title: "Pittsburgh, PA",
      venue: "David L. Lawrence Convention Center",
      firstDay: "2027-11-19",
      lastDay: "2027-11-21",
      link: `${scgCon}scg-con-pittsburgh-2027/`,
    },
    {
      id: "portland",
      title: "Portland, OR",
      venue: "Oregon Convention Center",
      firstDay: "2027-12-17",
      lastDay: "2027-12-19",
      link: `${scgCon}scg-con-portland-2027/`,
    },
  ],
  spotlights: [
    {
      id: "minneapolis",
      title: "Minneapolis, MN",
      subtitle: "Magic Spotlight: Star Trek",
      venue: "Minneapolis Convention Center",
      format: "Limited",
      firstDay: "2027-01-09",
      lastDay: "2027-01-10",
      link: spotlightLink,
    },
    {
      id: "seattle",
      title: "Seattle, WA",
      subtitle: "Magic Spotlight: Marvel Darkhold Destiny",
      venue: "Seattle Convention Center, Arch",
      format: "Modern",
      firstDay: "2027-04-24",
      lastDay: "2027-04-25",
      link: spotlightLink,
    },
    {
      id: "hartford",
      title: "Hartford, CT",
      subtitle: "Magic Spotlight: Kamigawa Titanbreach",
      venue: "Connecticut Convention Center",
      format: "Limited",
      firstDay: "2027-06-12",
      lastDay: "2027-06-13",
      link: spotlightLink,
    },
    {
      id: "washington",
      title: "Washington, DC",
      venue: "Walter E. Washington Convention Center",
      format: "Team Limited",
      firstDay: "2027-08-14",
      lastDay: "2027-08-15",
      link: spotlightLink,
    },
    {
      id: "dallas-fort-worth",
      title: "Dallas–Fort Worth, TX",
      subtitle: "Magic Spotlight: Zhalfir",
      venue: "Fort Worth Convention Center",
      format: "Pioneer",
      firstDay: "2027-10-23",
      lastDay: "2027-10-24",
      link: spotlightLink,
    },
  ],
  venues,
  // Source (issue #3): The Mana Refuge from the owner's screenshots of the Wizards event locator;
  // 5oz Knights' address from the store's site; other stores' RCQs from their Wizards event locator
  // listings, read 2026-12-08 (issue #18). 5oz Knights' RCQs and fee, and 2d6 Games' 2027 RCQs, from
  // the local organiser's Round 3 post, sent by the owner 2026-12-09 (issue #23). No fee where the
  // source gives none (Oinkers Island's 2027-01-17 listing shows 0; the post says "Price TBD").
  // Game HQ's and Mithril Adventures' RCQs from the same post and the owner, 2026-12-09 (issue #25):
  // Game HQ's 2027-02-21 date is not final, and Mithril Adventures' start time and fee are not
  // announced.
  // Invites from the same post, sent by the owner 2026-12-09 (issue #26): two at every Oinkers
  // Island RCQ and at Mithril Adventures' 2027-03-06, one everywhere else.
  // Links: the RCQ's Wizards event locator listing where it has one (event ids read from the
  // locator's API 2026-12-09, issue #31); Game HQ's are its Melee pages, from the post.
  // Five additional DZ and Mithril RCQs are from the Dec 15 Wizards locator report (issue #35).
  // The owner confirmed DZ Arena, whose address is on the venue's own site.
  // How to add one: docs/development/adding-events.md.
  rcqs: [
    {
      id: "2d6-games-2026-12-12",
      round: "round-3",
      date: "2026-12-12",
      startTime: "10:30",
      venue: "2d6-games",
      format: "Standard",
      fee: 28,
      link: locatorLink("2d6-games", 12427391),
    },
    {
      id: "5oz-knights-2026-12-13",
      round: "round-3",
      date: "2026-12-13",
      startTime: "13:00",
      venue: "5oz-knights",
      format: "Standard",
      fee: 25,
      link: locatorLink("5oz-knights", 12464394),
    },
    {
      id: "oinkers-island-2026-12-13",
      round: "round-3",
      date: "2026-12-13",
      startTime: "10:00",
      venue: "oinkers-island",
      format: "Limited",
      fee: 60,
      invites: 2,
      link: locatorLink("oinkers-island", 12410186),
    },
    {
      id: "mana-refuge-2026-12-19",
      round: "round-3",
      date: "2026-12-19",
      startTime: "13:00",
      venue: "mana-refuge",
      format: "Standard",
      fee: 25,
      link: locatorLink("mana-refuge", 12400163),
    },
    {
      id: "nevermore-books-2026-12-19",
      round: "round-3",
      date: "2026-12-19",
      startTime: "12:00",
      venue: "nevermore-books",
      format: "Standard",
      fee: 15,
      link: locatorLink("nevermore-books", 12321951),
    },
    {
      id: "dz-comics-2027-01-02",
      round: "round-3",
      date: "2027-01-02",
      startTime: "10:00",
      venue: "dz-comics",
      format: "Standard",
      fee: 25,
      link: locatorLink("dz-comics", 12479159),
    },
    {
      id: "mithril-adventures-2027-01-02",
      round: "round-3",
      date: "2027-01-02",
      startTime: "12:00",
      venue: "mithril-adventures",
      format: "Standard",
      fee: 35,
      link: locatorLink("mithril-adventures", 12487729),
    },
    {
      id: "dz-comics-2027-01-03",
      round: "round-3",
      date: "2027-01-03",
      startTime: "12:00",
      venue: "dz-comics",
      format: "Limited",
      fee: 50,
      link: locatorLink("dz-comics", 12479335),
    },
    {
      id: "game-hq-2027-01-09",
      round: "round-3",
      date: "2027-01-09",
      startTime: "12:00",
      venue: "game-hq",
      format: "Standard",
      fee: 25,
      link: "https://melee.gg/Tournament/View/517789",
    },
    {
      id: "5oz-knights-2027-01-10",
      round: "round-3",
      date: "2027-01-10",
      startTime: "13:00",
      venue: "5oz-knights",
      format: "Standard",
      fee: 25,
    },
    {
      id: "2d6-games-2027-01-16",
      round: "round-3",
      date: "2027-01-16",
      startTime: "10:30",
      venue: "2d6-games",
      format: "Standard",
    },
    {
      id: "mana-refuge-2027-01-16",
      round: "round-3",
      date: "2027-01-16",
      startTime: "13:00",
      venue: "mana-refuge",
      format: "Standard",
      fee: 25,
      link: locatorLink("mana-refuge", 12400522),
    },
    {
      id: "nevermore-books-2027-01-16",
      round: "round-3",
      date: "2027-01-16",
      startTime: "12:00",
      venue: "nevermore-books",
      format: "Standard",
      fee: 15,
      link: locatorLink("nevermore-books", 12347297),
    },
    {
      id: "oinkers-island-2027-01-17",
      round: "round-3",
      date: "2027-01-17",
      startTime: "11:00",
      venue: "oinkers-island",
      format: "Standard",
      invites: 2,
      link: locatorLink("oinkers-island", 12410198),
    },
    {
      id: "game-hq-2027-01-30",
      round: "round-3",
      date: "2027-01-30",
      startTime: "15:00",
      venue: "game-hq",
      format: "Limited",
      fee: 50,
      link: "https://melee.gg/Tournament/View/517823",
    },
    {
      id: "oinkers-island-2027-01-31",
      round: "round-3",
      date: "2027-01-31",
      startTime: "10:00",
      venue: "oinkers-island",
      format: "Limited",
      fee: 60,
      invites: 2,
      link: locatorLink("oinkers-island", 12410187),
    },
    {
      id: "5oz-knights-2027-02-07",
      round: "round-3",
      date: "2027-02-07",
      startTime: "13:00",
      venue: "5oz-knights",
      format: "Standard",
      fee: 25,
    },
    {
      id: "dz-comics-2027-02-13",
      round: "round-3",
      date: "2027-02-13",
      startTime: "10:00",
      venue: "dz-comics",
      format: "Standard",
      fee: 25,
      link: locatorLink("dz-comics", 12479387),
    },
    {
      id: "2d6-games-2027-02-13",
      round: "round-3",
      date: "2027-02-13",
      startTime: "10:30",
      venue: "2d6-games",
      format: "Standard",
    },
    {
      id: "mana-refuge-2027-02-20",
      round: "round-3",
      date: "2027-02-20",
      startTime: "12:00",
      venue: "mana-refuge",
      format: "Limited",
      fee: 50,
      link: locatorLink("mana-refuge", 12400555),
    },
    {
      id: "nevermore-books-2027-02-20",
      round: "round-3",
      date: "2027-02-20",
      startTime: "12:00",
      venue: "nevermore-books",
      format: "Standard",
      fee: 15,
      link: locatorLink("nevermore-books", 12347439),
    },
    {
      id: "mithril-adventures-2027-02-20",
      round: "round-3",
      date: "2027-02-20",
      startTime: "12:00",
      venue: "mithril-adventures",
      format: "Standard",
      fee: 35,
      link: locatorLink("mithril-adventures", 12487730),
    },
    {
      id: "game-hq-2027-02-21",
      round: "round-3",
      date: "2027-02-21",
      startTime: "12:00",
      tentative: true,
      venue: "game-hq",
      format: "Standard",
      fee: 25,
      link: "https://melee.gg/Tournament/View/517834",
    },
    {
      id: "mithril-adventures-2027-03-06",
      round: "round-3",
      date: "2027-03-06",
      venue: "mithril-adventures",
      format: "Standard",
      invites: 2,
    },
  ],
};

function loadSchedule(raw: unknown): { data: Schedule; entries: ScheduleEntries } {
  const result = parseScheduleData(raw);
  if (!result.ok) throw new Error(`Invalid schedule data:\n${result.message}`);
  return result;
}

const loaded = loadSchedule(rawSchedule);

/** The schedule the page shows, validated when this module loads so bad data fails the build. */
export const realSchedule: Schedule = loaded.data;
/** The same schedule as listed (venues by id), which the Locator check compares with the locator. */
export const realEntries: ScheduleEntries = loaded.entries;
