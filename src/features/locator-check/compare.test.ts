import { describe, expect, it } from "vitest";
import { compareWithLocator, type Finding } from "./compare.ts";
import {
  mergeListings,
  parseSearchPage,
  parseStore,
  type Listing,
  type Store,
} from "./listings.ts";
import { recordedCentres, recordedSearch, recordedStores } from "./recorded.fixture.ts";
import { locatorLinkTo, scheduleOn20261209 } from "./schedule-2026-12-09.fixture.ts";

function recordedListings(): Listing[] {
  const pages = recordedCentres.map((centre) => {
    const page = parseSearchPage(recordedSearch(centre));
    if (!page.ok) throw new Error(page.message);
    return page.value;
  });
  const merged = mergeListings(pages);
  if (!merged.ok) throw new Error(merged.message);
  return merged.value;
}

const listings = recordedListings();
const stores: Store[] = recordedStores().map((raw) => {
  const store = parseStore(raw);
  if (!store.ok) throw new Error(store.message);
  return store.value;
});

/** A recorded Listing, by its event id. */
function recorded(eventId: number): Listing {
  const listing = listings.find((candidate) => candidate.eventId === eventId);
  if (listing === undefined) throw new Error(`no recorded Listing ${eventId}`);
  return listing;
}

/** The recorded Listings with one of them changed. */
function withChanged(eventId: number, changes: Partial<Listing>): Listing[] {
  return listings.map((listing) =>
    listing.eventId === eventId ? { ...listing, ...changes } : listing,
  );
}

const FIVE_OZ = 12464394;
const MANA_REFUGE_JANUARY = 12400522;

/** A new Listing: the recorded 5oz Knights one on another day, under another event id. */
function listed(eventId: number, changes: Partial<Listing>): Listing {
  return { ...recorded(FIVE_OZ), eventId, ...changes };
}

const normanStore: Store = {
  id: 30001,
  name: "Wizard's Asylum",
  city: "Norman",
  state: "OK",
  address: "749 Asp Ave",
  postalAddress: "749 Asp Ave, Norman, OK, 73069, US",
};
const joplinStore: Store = {
  id: 30002,
  name: "Doom Planet",
  city: "Joplin",
  state: "MO",
  address: "2601 E 7th St",
  postalAddress: "2601 E 7th St, Joplin, MO, 64801, US",
};

type Given = {
  readonly entries?: ReturnType<typeof scheduleOn20261209>;
  readonly listings?: readonly Listing[];
  readonly stores?: readonly Store[];
  readonly today?: string;
};

function findings(given: Given = {}): Finding[] {
  return compareWithLocator({
    entries: given.entries ?? scheduleOn20261209(),
    listings: given.listings ?? listings,
    stores: given.stores ?? stores,
    today: given.today ?? "2026-12-09",
  });
}

describe("compareWithLocator", () => {
  it("finds nothing between the 2026-12-09 responses and the schedule of that day", () => {
    expect(findings()).toEqual([]);
  });

  describe("Listing found", () => {
    it("reports an RCQ without a link whose venue's store now lists it that day", () => {
      const found = listed(12500001, { date: "2027-01-10" });
      expect(findings({ listings: [...listings, found] })).toEqual([
        {
          kind: "listing-found",
          rcqId: "5oz-knights-2027-01-10",
          venueId: "5oz-knights",
          eventId: 12500001,
        },
      ]);
    });

    it("leaves a link that goes elsewhere, and still compares the Listing", () => {
      const entries = scheduleOn20261209({ venues: { "game-hq": { locatorStoreId: 30003 } } });
      const same = listed(12500002, { storeId: 30003, date: "2027-01-09", startTime: "12:00" });
      const gameHq: Store = { ...normanStore, id: 30003, name: "Game HQ", city: "Oklahoma City" };
      const given = { entries, stores: [...stores, gameHq] };
      expect(findings({ ...given, listings: [...listings, same] })).toEqual([]);
      const later = { ...same, startTime: "13:00" };
      expect(findings({ ...given, listings: [...listings, later] })).toEqual([
        {
          kind: "difference",
          rcqId: "game-hq-2027-01-09",
          eventId: 12500002,
          field: "startTime",
          site: "12:00",
          listing: "13:00",
          line: 'startTime: "13:00",',
        },
      ]);
    });
  });

  describe("Difference", () => {
    const difference = { kind: "difference", rcqId: "mana-refuge-2027-01-16" };

    it("reports a linked RCQ whose Listing moved to another date", () => {
      const moved = withChanged(MANA_REFUGE_JANUARY, { date: "2027-01-23" });
      expect(findings({ listings: moved })).toEqual([
        {
          ...difference,
          eventId: MANA_REFUGE_JANUARY,
          field: "date",
          site: "2027-01-16",
          listing: "2027-01-23",
          line: 'date: "2027-01-23",',
        },
      ]);
    });

    it("reports another start time, fee and format, each on its own", () => {
      const changed = withChanged(MANA_REFUGE_JANUARY, {
        startTime: "12:30",
        cost: 3050,
        format: "MODERN",
      });
      expect(findings({ listings: changed })).toEqual([
        {
          ...difference,
          eventId: MANA_REFUGE_JANUARY,
          field: "startTime",
          site: "13:00",
          listing: "12:30",
          line: 'startTime: "12:30",',
        },
        {
          ...difference,
          eventId: MANA_REFUGE_JANUARY,
          field: "fee",
          site: "$25",
          listing: "$30.50",
          line: "fee: 30.5,",
        },
        {
          ...difference,
          eventId: MANA_REFUGE_JANUARY,
          field: "format",
          site: "Standard",
          listing: "Modern",
          line: 'format: "Modern",',
        },
      ]);
    });

    it.each(["SEALED_DECK", "BOOSTER_DRAFT"])("reads %s as Limited", (format) => {
      const [finding] = findings({ listings: withChanged(MANA_REFUGE_JANUARY, { format }) });
      expect(finding).toMatchObject({ field: "format", listing: "Limited" });
      // Mana Refuge's 2027-02-20 RCQ is Limited on the site and SEALED_DECK on the locator.
      expect(findings({ listings: withChanged(12400555, { format }) })).toEqual([]);
    });

    it("shows a format the site does not have as the locator gives it, with no line to paste", () => {
      const changed = withChanged(MANA_REFUGE_JANUARY, { format: "TWO_HEADED_GIANT" });
      expect(findings({ listings: changed })).toEqual([
        {
          ...difference,
          eventId: MANA_REFUGE_JANUARY,
          field: "format",
          site: "Standard",
          listing: "TWO_HEADED_GIANT",
          line: undefined,
        },
      ]);
    });

    it("reports a start time and a fee the Listing has and the site lacks", () => {
      const entries = scheduleOn20261209({
        venues: { "mithril-adventures": { locatorStoreId: 30004 } },
      });
      const mithril: Store = { ...normanStore, id: 30004, city: "Okmulgee" };
      const found = listed(12500003, { storeId: 30004, date: "2027-03-06", cost: 2000 });
      const reported = findings({
        entries,
        listings: [...listings, found],
        stores: [...stores, mithril],
      });
      expect(reported).toEqual([
        {
          kind: "listing-found",
          rcqId: "mithril-adventures-2027-03-06",
          venueId: "mithril-adventures",
          eventId: 12500003,
        },
        {
          kind: "difference",
          rcqId: "mithril-adventures-2027-03-06",
          eventId: 12500003,
          field: "startTime",
          site: undefined,
          listing: "13:00",
          line: 'startTime: "13:00",',
        },
        {
          kind: "difference",
          rcqId: "mithril-adventures-2027-03-06",
          eventId: 12500003,
          field: "fee",
          site: undefined,
          listing: "$20",
          line: "fee: 20,",
        },
      ]);
    });

    it("never reads a Listing cost of 0 as a fee, against an RCQ with or without one", () => {
      // 5oz Knights' RCQ has a fee; Oinkers Island's 2027-01-17 has none and is recorded at 0.
      expect(recorded(12410198).cost).toBe(0);
      expect(findings({ listings: withChanged(FIVE_OZ, { cost: 0 }) })).toEqual([]);
    });
  });

  describe("Listing gone", () => {
    it("reports a linked RCQ whose Listing is no longer in the results", () => {
      const without = listings.filter((listing) => listing.eventId !== MANA_REFUGE_JANUARY);
      expect(findings({ listings: without })).toEqual([
        {
          kind: "listing-gone",
          rcqId: "mana-refuge-2027-01-16",
          eventId: MANA_REFUGE_JANUARY,
          status: undefined,
        },
      ]);
    });

    it("reports a linked RCQ whose Listing is no longer Scheduled, and nothing else about it", () => {
      const cancelled = withChanged(MANA_REFUGE_JANUARY, { status: "Cancelled", cost: 9900 });
      expect(findings({ listings: cancelled })).toEqual([
        {
          kind: "listing-gone",
          rcqId: "mana-refuge-2027-01-16",
          eventId: MANA_REFUGE_JANUARY,
          status: "Cancelled",
        },
      ]);
    });
  });

  describe("RCQ the site lacks", () => {
    it("drafts an RCQ for an unmatched Listing at a venue on the site", () => {
      const extra = listed(12500004, {
        storeId: 23472,
        name: "RCQ | 2026-27 Round 3 at Nevermore",
        date: "2027-03-06",
        startTime: "12:00",
        cost: 1500,
        format: "PIONEER",
      });
      expect(findings({ listings: [...listings, extra] })).toEqual([
        {
          kind: "rcq-lacking",
          eventId: 12500004,
          listingName: "RCQ | 2026-27 Round 3 at Nevermore",
          storeName: "Nevermore Books",
          locatorFormat: "PIONEER",
          round: "round-3",
          rcq: {
            id: "nevermore-books-2027-03-06",
            date: "2027-03-06",
            startTime: "12:00",
            venue: "nevermore-books",
            format: "Pioneer",
            fee: 15,
          },
          venue: undefined,
        },
      ]);
    });

    it("drafts the venue too for an Oklahoma store the site does not have", () => {
      const extra = listed(12500005, { storeId: 30001, date: "2027-02-06", cost: 0 });
      const [finding] = findings({
        listings: [...listings, extra],
        stores: [...stores, normanStore],
      });
      expect(finding).toMatchObject({
        kind: "rcq-lacking",
        storeName: "Wizard's Asylum",
        rcq: { id: "wizards-asylum-2027-02-06", venue: "wizards-asylum", fee: undefined },
        venue: {
          id: "wizards-asylum",
          name: "Wizard's Asylum",
          city: "Norman",
          state: "OK",
          address: "749 Asp Ave, Norman, OK, 73069, US",
          timezone: undefined,
          locatorStoreId: 30001,
        },
      });
    });

    it("reports a venue on the site that is out of state, and ignores other out-of-state stores", () => {
      const joplin = listed(12500006, { storeId: 30002, date: "2027-02-06" });
      const given = { listings: [...listings, joplin], stores: [...stores, joplinStore] };
      expect(findings(given)).toEqual([]);

      const entries = scheduleOn20261209({
        venues: { "dz-comics": { state: "MO", city: "Joplin", locatorStoreId: 30002 } },
      });
      expect(findings({ ...given, entries })).toMatchObject([
        { kind: "rcq-lacking", eventId: 12500006, rcq: { venue: "dz-comics" }, venue: undefined },
      ]);
    });

    it("numbers the id of a second RCQ at a venue on one day", () => {
      const second = listed(12500007, { date: "2026-12-13", startTime: "18:00" });
      expect(findings({ listings: [...listings, second] })).toMatchObject([
        { kind: "rcq-lacking", rcq: { id: "5oz-knights-2026-12-13-2" } },
      ]);
    });

    it("leaves the format out of the draft when the site has no such format", () => {
      const extra = listed(12500008, { storeId: 23472, date: "2027-03-06", format: "COMMANDER" });
      expect(findings({ listings: [...listings, extra] })).toMatchObject([
        { kind: "rcq-lacking", locatorFormat: "COMMANDER", rcq: { format: undefined } },
      ]);
    });

    it("ignores a Listing that is not Scheduled", () => {
      const extra = listed(12500009, { storeId: 23472, date: "2027-03-06", status: "Cancelled" });
      expect(findings({ listings: [...listings, extra] })).toEqual([]);
    });
  });

  describe("Outside the listed Rounds", () => {
    it("reports an unmatched Listing dated in no Round under its own kind, with no Round", () => {
      const extra = listed(12500010, { storeId: 23472, date: "2027-03-20" });
      const [finding, ...rest] = findings({ listings: [...listings, extra] });
      expect(rest).toEqual([]);
      expect(finding).toMatchObject({
        kind: "outside-rounds",
        eventId: 12500010,
        rcq: { id: "nevermore-books-2027-03-20", date: "2027-03-20" },
      });
      expect(finding).not.toHaveProperty("round");
    });
  });

  describe("Probable match", () => {
    it("reports an Oklahoma store's Listing in the city, on the date, of an RCQ whose venue has no store id", () => {
      const okmulgee: Store = { ...normanStore, id: 30004, name: "Mithril", city: "okmulgee " };
      const probable = listed(12500011, { storeId: 30004, date: "2027-03-06" });
      const given = { listings: [...listings, probable], stores: [...stores, okmulgee] };
      expect(findings(given)).toEqual([
        {
          kind: "probable-match",
          rcqId: "mithril-adventures-2027-03-06",
          venueId: "mithril-adventures",
          eventId: 12500011,
          storeId: 30004,
          storeName: "Mithril",
          storeAddress: "749 Asp Ave, Norman, OK, 73069, US",
        },
      ]);
    });

    it("is not offered a store that is another venue's, or one out of state", () => {
      // Tulsa is 2d6 Games' city; move an RCQ to DZ Comics there, which has no store id.
      const entries = scheduleOn20261209({
        venues: { "dz-comics": { city: "Tulsa" } },
        rcqs: { "game-hq-2027-01-09": { venue: "dz-comics" } },
      });
      const at2d6 = listed(12500012, { storeId: 17825, date: "2027-01-09" });
      const inMissouri = listed(12500017, { storeId: 30002, date: "2027-01-09" });
      const reported = findings({
        entries,
        listings: [...listings, at2d6, inMissouri],
        stores: [...stores, { ...joplinStore, city: "Tulsa" }],
      });
      expect(reported).toMatchObject([{ kind: "rcq-lacking", rcq: { venue: "2d6-games" } }]);
      expect(reported).toHaveLength(1);
    });
  });

  describe("Ambiguous", () => {
    it("reports two Listings for one RCQ instead of matching either", () => {
      const morning = listed(12500013, { date: "2027-01-10", startTime: "10:00" });
      const evening = listed(12500014, { date: "2027-01-10", startTime: "18:00", cost: 9900 });
      expect(findings({ listings: [...listings, morning, evening] })).toEqual([
        { kind: "ambiguous", rcqId: "5oz-knights-2027-01-10", eventIds: [12500013, 12500014] },
      ]);
    });
  });

  describe("before today", () => {
    it("compares no RCQ dated before today, even when its Listing is gone", () => {
      // The search starts today, so earlier Listings are not in its results.
      const later = listings.filter((listing) => listing.date >= "2026-12-20");
      expect(findings({ listings: later, today: "2026-12-20" })).toEqual([]);
    });

    it("compares an RCQ dated today", () => {
      const without = listings.filter((listing) => listing.eventId !== 12400163);
      expect(findings({ listings: without, today: "2026-12-19" })).toMatchObject([
        { kind: "listing-gone", rcqId: "mana-refuge-2026-12-19" },
      ]);
      expect(findings({ today: "2026-12-19" })).toEqual([]);
    });

    it("reports no Listing dated before today", () => {
      const stale = listed(12500015, { storeId: 23472, date: "2026-12-08" });
      expect(findings({ listings: [...listings, stale] })).toEqual([]);
    });
  });

  it("compares no RCQ dated past the 120 days the search covers", () => {
    // From 2026-12-09 the search ends before 2027-04-08; a linked RCQ after that is not "gone".
    const far = { date: "2027-04-08", link: locatorLinkTo(12599999) };
    const entries = scheduleOn20261209({ rcqs: { "game-hq-2027-02-21": far } }, "2027-04-30");
    expect(findings({ entries })).toEqual([]);
    const lastDay = { ...far, date: "2027-04-07" };
    const within = scheduleOn20261209({ rcqs: { "game-hq-2027-02-21": lastDay } }, "2027-04-30");
    expect(findings({ entries: within })).toMatchObject([
      { kind: "listing-gone", rcqId: "game-hq-2027-02-21" },
    ]);
  });

  it("matches a linked RCQ by event id alone, whatever store lists it", () => {
    const entries = scheduleOn20261209({
      rcqs: { "game-hq-2027-01-09": { link: locatorLinkTo(12500016) } },
    });
    const elsewhere = listed(12500016, { date: "2027-01-09", startTime: "12:00" });
    expect(findings({ entries, listings: [...listings, elsewhere] })).toEqual([]);
  });
});
