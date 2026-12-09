/**
 * The Locator check's comparison: the schedule as listed, the locator's Listings and store records,
 * and today's date in; findings out. Pure, and it never changes the schedule.
 * What each finding means: docs/development/locator-check.md.
 */
import { formatFee } from "../schedule/format.ts";
import type { ListedRcq, ScheduleEntries, Venue } from "../schedule/schedule-schema.ts";
import { defaultTimeZone } from "../schedule/local-time.ts";
import { searchEndDate, type Listing, type Store } from "./listings.ts";

type SiteFormat = ListedRcq["format"];

/** The `rcqs` entry a Listing would become; `invites` is never drafted. */
type RcqDraft = {
  readonly id: string;
  readonly date: string;
  readonly startTime: string;
  /** A venue id: one on the site, or the drafted venue's. */
  readonly venue: string;
  /** Left out when the site has no such format. */
  readonly format: SiteFormat | undefined;
  /** Dollars; left out when the Listing states no price. */
  readonly fee: number | undefined;
};

/** The `venues` entry a store the site does not have would become. */
type VenueDraft = {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly state: string;
  readonly address: string;
  /** Only when not Central. */
  readonly timezone: string | undefined;
  readonly locatorStoreId: number;
};

type Lacking = {
  readonly eventId: number;
  readonly listingName: string;
  readonly storeName: string;
  /** The format as the locator gives it. */
  readonly locatorFormat: string;
  readonly rcq: RcqDraft;
  readonly venue: VenueDraft | undefined;
};

type DifferenceField = "date" | "startTime" | "fee" | "format";

export type Finding =
  /** An RCQ without a link now has a Listing. */
  | {
      readonly kind: "listing-found";
      readonly rcqId: string;
      readonly venueId: string;
      readonly eventId: number;
    }
  /** A matched RCQ differs from its Listing, or lacks a start time or fee the Listing has. */
  | {
      readonly kind: "difference";
      readonly rcqId: string;
      readonly eventId: number;
      readonly field: DifferenceField;
      /** The site's value; none when the site lacks it. */
      readonly site: string | undefined;
      readonly listing: string;
      /** The replacement line; none when the site has no such format. */
      readonly line: string | undefined;
    }
  /** A locator-linked RCQ whose Listing is not in the results (no status) or is not Scheduled. */
  | {
      readonly kind: "listing-gone";
      readonly rcqId: string;
      readonly eventId: number;
      readonly status: string | undefined;
    }
  /** An unmatched Listing from an Oklahoma store or a venue on the site. */
  | ({ readonly kind: "rcq-lacking"; readonly round: string } & Lacking)
  /** The same, dated in no Round the data holds. */
  | ({ readonly kind: "outside-rounds" } & Lacking)
  /** An Oklahoma store's Listing in the city, on the date, of an RCQ whose venue has no store id. */
  | {
      readonly kind: "probable-match";
      readonly rcqId: string;
      readonly venueId: string;
      readonly eventId: number;
      readonly storeId: number;
      readonly storeName: string;
      readonly storeAddress: string;
    }
  /** Two or more Listings could be the RCQ's, so none is matched. */
  | { readonly kind: "ambiguous"; readonly rcqId: string; readonly eventIds: readonly number[] };

type LocatorCheckInput = {
  readonly entries: Pick<ScheduleEntries, "rounds" | "venues" | "rcqs">;
  readonly listings: readonly Listing[];
  /** The record of every store that has a Listing. */
  readonly stores: readonly Store[];
  /** Today's date in Central; nothing dated before it, or past what the search covers, is compared. */
  readonly today: string;
};

const SCHEDULED = "Scheduled";
const HOME_STATE = "OK";

/** The event id in a link that `locatorLink` wrote; none for any other link. */
function locatorEventId(link: string | undefined): number | undefined {
  if (link === undefined) return undefined;
  const found = /^https:\/\/locator\.wizards\.com\/.*[?&]eventId=(\d+)(?:&|$)/.exec(link);
  return found === null ? undefined : Number(found[1]);
}

/** The site's format for the locator's; none when the site has no such format. */
function siteFormat(locatorFormat: string): SiteFormat | undefined {
  if (locatorFormat === "STANDARD") return "Standard";
  if (locatorFormat === "PIONEER") return "Pioneer";
  if (locatorFormat === "MODERN") return "Modern";
  // Sealed and draft are both Limited; a team format is not drafted.
  if (/SEALED|DRAFT/.test(locatorFormat) && !locatorFormat.includes("TEAM")) return "Limited";
  return undefined;
}

function sameCity(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** "Wizard's Asylum" becomes "wizards-asylum". */
function slug(name: string): string {
  return name
    .toLowerCase()
    .replaceAll(/['’]/g, "")
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "");
}

/** `base`, or `base-2`, `base-3`… when it is taken; the id it returns is taken from then on. */
function freeId(base: string, taken: Set<string>): string {
  let id = base;
  for (let count = 2; taken.has(id); count += 1) id = `${base}-${count}`;
  taken.add(id);
  return id;
}

/** The fee a Listing states, in dollars; a cost of 0 is "not stated", never a free RCQ. */
function feeOf(listing: Listing): number | undefined {
  return listing.cost > 0 ? listing.cost / 100 : undefined;
}

/** A store's full address as the locator writes it. */
function addressOf(store: Store): string {
  return store.postalAddress ?? store.address;
}

/** What differs between an RCQ and the Listing it matches. */
function differences(rcq: ListedRcq, listing: Listing): Finding[] {
  const found: Finding[] = [];
  const difference = (
    field: DifferenceField,
    site: string | undefined,
    listed: string,
    line: string | undefined,
  ): void => {
    found.push({
      kind: "difference",
      rcqId: rcq.id,
      eventId: listing.eventId,
      field,
      site,
      listing: listed,
      line,
    });
  };

  if (listing.date !== rcq.date) {
    difference("date", rcq.date, listing.date, `date: "${listing.date}",`);
  }
  const siteStart = rcq.time.kind === "announced" ? rcq.time.start : undefined;
  if (listing.startTime !== siteStart) {
    difference("startTime", siteStart, listing.startTime, `startTime: "${listing.startTime}",`);
  }
  const listedFee = feeOf(listing);
  if (listedFee !== undefined && listedFee !== rcq.fee) {
    difference(
      "fee",
      rcq.fee === undefined ? undefined : formatFee(rcq.fee),
      formatFee(listedFee),
      `fee: ${listedFee},`,
    );
  }
  const format = siteFormat(listing.format);
  if (format !== rcq.format) {
    difference(
      "format",
      rcq.format,
      format ?? listing.format,
      format === undefined ? undefined : `format: "${format}",`,
    );
  }
  return found;
}

/** One run's inputs, and the Listings its passes have claimed so far. */
type Comparison = LocatorCheckInput & {
  /** Event ids matched, reported or linked: no later pass may use them. */
  readonly claimed: Set<number>;
};

/** Listings that could still be some RCQ's: upcoming, Scheduled and not yet claimed. */
function unclaimed({ listings, today, claimed }: Comparison): Listing[] {
  return listings.filter(
    (listing) =>
      listing.date >= today && listing.status === SCHEDULED && !claimed.has(listing.eventId),
  );
}

function storeOf({ stores }: Comparison, listing: Listing): Store {
  const store = stores.find((candidate) => candidate.id === listing.storeId);
  // The caller fetches every Listing's store, so this is a bug, not a finding.
  if (store === undefined) throw new Error(`no store record for store ${listing.storeId}`);
  return store;
}

function venueOf({ entries }: Comparison, rcq: ListedRcq): Venue {
  const venue = entries.venues.find((candidate) => candidate.id === rcq.venue);
  if (venue === undefined) throw new Error(`rcq "${rcq.id}": venue "${rcq.venue}" is not listed`);
  return venue;
}

/** 1. An RCQ with a locator link is matched by the link's event id alone. */
function compareLinked(comparison: Comparison, rcq: ListedRcq, eventId: number): Finding[] {
  comparison.claimed.add(eventId);
  const listing = comparison.listings.find((candidate) => candidate.eventId === eventId);
  return listing === undefined || listing.status !== SCHEDULED
    ? [{ kind: "listing-gone", rcqId: rcq.id, eventId, status: listing?.status }]
    : differences(rcq, listing);
}

/** 2. Any other RCQ is matched by its venue's store and its date; the start time is not part of it. */
function compareByStore(comparison: Comparison, rcq: ListedRcq, venue: Venue): Finding[] {
  const candidates = unclaimed(comparison).filter(
    (listing) => listing.storeId === venue.locatorStoreId && listing.date === rcq.date,
  );
  for (const candidate of candidates) comparison.claimed.add(candidate.eventId);
  const [listing, ...others] = candidates;
  if (listing === undefined) return [];
  if (others.length > 0) {
    const eventIds = candidates.map((candidate) => candidate.eventId);
    return [{ kind: "ambiguous", rcqId: rcq.id, eventIds }];
  }
  const compared = differences(rcq, listing);
  // A link that goes elsewhere (a Melee page) stays; the Listing is still compared.
  if (rcq.link !== undefined) return compared;
  const { eventId } = listing;
  return [{ kind: "listing-found", rcqId: rcq.id, venueId: venue.id, eventId }, ...compared];
}

/** 3. A venue with no store id: an Oklahoma store's Listing in its city that day is probable. */
function probableMatches(comparison: Comparison, rcq: ListedRcq, venue: Venue): Finding[] {
  const venueStoreIds = new Set(comparison.entries.venues.map((listed) => listed.locatorStoreId));
  const found: Finding[] = [];
  for (const listing of unclaimed(comparison)) {
    const store = storeOf(comparison, listing);
    const probable =
      listing.date === rcq.date &&
      store.state === HOME_STATE &&
      !venueStoreIds.has(store.id) &&
      sameCity(store.city, venue.city);
    if (!probable) continue;
    comparison.claimed.add(listing.eventId);
    found.push({
      kind: "probable-match",
      rcqId: rcq.id,
      venueId: venue.id,
      eventId: listing.eventId,
      storeId: store.id,
      storeName: store.name,
      storeAddress: addressOf(store),
    });
  }
  return found;
}

/** 4 and 5. What is left is an RCQ the site lacks, when it is an Oklahoma store's or a venue's. */
function lackingRcqs(comparison: Comparison): Finding[] {
  const { entries } = comparison;
  const takenRcqIds = new Set(entries.rcqs.map((rcq) => rcq.id));
  const takenVenueIds = new Set(entries.venues.map((venue) => venue.id));
  /** By store id, so a store's second Listing names the venue its first drafted. */
  const draftedVenueIds = new Map<number, string>();
  const found: Finding[] = [];
  for (const listing of unclaimed(comparison)) {
    const store = storeOf(comparison, listing);
    const venue = entries.venues.find((candidate) => candidate.locatorStoreId === store.id);
    if (venue === undefined && store.state !== HOME_STATE) continue;

    let venueId = venue?.id ?? draftedVenueIds.get(store.id);
    let venueDraft: VenueDraft | undefined;
    if (venueId === undefined) {
      venueId = freeId(slug(store.name), takenVenueIds);
      draftedVenueIds.set(store.id, venueId);
      venueDraft = {
        id: venueId,
        name: store.name,
        city: store.city,
        state: store.state,
        address: addressOf(store),
        timezone: listing.timeZone === defaultTimeZone ? undefined : listing.timeZone,
        locatorStoreId: store.id,
      };
    }
    const lacking: Lacking = {
      eventId: listing.eventId,
      listingName: listing.name,
      storeName: store.name,
      locatorFormat: listing.format,
      rcq: {
        id: freeId(`${venueId}-${listing.date}`, takenRcqIds),
        date: listing.date,
        startTime: listing.startTime,
        venue: venueId,
        format: siteFormat(listing.format),
        fee: feeOf(listing),
      },
      venue: venueDraft,
    };
    const round = entries.rounds.find(
      (candidate) => candidate.startDate <= listing.date && listing.date <= candidate.endDate,
    );
    found.push(
      round === undefined
        ? { kind: "outside-rounds", ...lacking }
        : { kind: "rcq-lacking", round: round.id, ...lacking },
    );
  }
  return found;
}

function hasStore({ venue }: { readonly venue: Venue }): boolean {
  return venue.locatorStoreId !== undefined;
}

/** Each RCQ dated today or later, with how it is matched: the link's event id, the venue's store, or neither. */
export function compareWithLocator(input: LocatorCheckInput): Finding[] {
  const comparison: Comparison = { ...input, claimed: new Set() };
  // The search ends 120 days ahead, so a later RCQ's Listing is unknown, not gone.
  const lastDate = searchEndDate(input.today);
  const linked: { rcq: ListedRcq; eventId: number }[] = [];
  const unlinked: { rcq: ListedRcq; venue: Venue }[] = [];
  for (const rcq of input.entries.rcqs) {
    if (rcq.date < input.today || rcq.date >= lastDate) continue;
    const eventId = locatorEventId(rcq.link);
    if (eventId === undefined) unlinked.push({ rcq, venue: venueOf(comparison, rcq) });
    else linked.push({ rcq, eventId });
  }

  // In this order: each pass claims its Listings before the next looks for candidates.
  return [
    ...linked.flatMap(({ rcq, eventId }) => compareLinked(comparison, rcq, eventId)),
    ...unlinked
      .filter(hasStore)
      .flatMap(({ rcq, venue }) => compareByStore(comparison, rcq, venue)),
    ...unlinked
      .filter((match) => !hasStore(match))
      .flatMap(({ rcq, venue }) => probableMatches(comparison, rcq, venue)),
    ...lackingRcqs(comparison),
  ];
}
