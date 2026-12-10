/**
 * The Wizards event locator's public, undocumented API: where to ask, and how to read what it
 * answers. Every response is untrusted, so it is parsed here and nothing else reads it raw.
 * Facts about the API: docs/development/locator-check.md.
 */
import { z } from "zod";
import { defaultTimeZone, instantAt, localDateOf, localTimeOf } from "../schedule/local-time.ts";

const API = "https://api.tabletop.wizards.com/event-reservations-service";
/** Every RCQ Listing carries this tag, and the search filters on it. */
const RCQ_TAG = "regional_championship_qualifier";
/** The API caps the radius at about 160 km, so one search cannot cover Oklahoma. */
const MAX_METERS = 160_000;
const PAGE_SIZE = 100;
const DAYS_AHEAD = 120;

type SearchCentre = { readonly name: string; readonly lat: number; readonly lng: number };

/** Together these returned every known Oklahoma Listing on 2026-12-09. */
export const searchCentres: readonly SearchCentre[] = [
  { name: "Oklahoma City", lat: 35.47, lng: -97.52 },
  { name: "Tulsa", lat: 36.15, lng: -95.99 },
  { name: "Lawton", lat: 34.6, lng: -98.4 },
  { name: "the panhandle", lat: 36.6, lng: -101.5 },
  { name: "the south-east", lat: 34.2, lng: -95.5 },
  { name: "the north-west", lat: 36.4, lng: -98.9 },
];

type SearchWindow = { readonly from: Date; readonly to: Date };

/** The first date the search does not cover: 120 days after `today`. */
export function searchEndDate(today: string): string {
  const end = new Date(Date.parse(`${today}T00:00:00Z`) + DAYS_AHEAD * 24 * 60 * 60 * 1000);
  return end.toISOString().slice(0, 10);
}

/** From the start of `today` (a Central date) to 120 days ahead, whatever Rounds the data holds. */
export function searchWindow(today: string): SearchWindow {
  return {
    from: instantAt(today, "00:00", defaultTimeZone),
    to: instantAt(searchEndDate(today), "00:00", defaultTimeZone),
  };
}

export function searchUrl(centre: SearchCentre, page: number, window: SearchWindow): string {
  const query = new URLSearchParams({
    lat: String(centre.lat),
    lng: String(centre.lng),
    maxMeters: String(MAX_METERS),
    pageSize: String(PAGE_SIZE),
    page: String(page),
    startDate: window.from.toISOString(),
    endDate: window.to.toISOString(),
    tag: RCQ_TAG,
  });
  return `${API}/events/search?${query.toString()}`;
}

export function storeUrl(storeId: number): string {
  return `${API}/organizations/${storeId}`;
}

const ianaTimeZone = z.string().refine((value) => {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: value }).resolvedOptions().timeZone !== "";
  } catch {
    return false;
  }
}, "must be an IANA timezone");

const listingSchema = z
  .object({
    eventId: z.int().positive(),
    organizationId: z.int().positive(),
    status: z.string(),
    name: z.string(),
    /** Cents; 0 when the store entered no price. */
    cost: z.number().nonnegative(),
    format: z.string(),
    startDatetime: z.iso.datetime(),
    timeZone: ianaTimeZone,
    streetAddress: z.string().optional(),
  })
  .transform(({ organizationId, startDatetime, streetAddress, ...rest }) => {
    const start = new Date(startDatetime);
    return {
      ...rest,
      storeId: organizationId,
      /** The day and time it starts, on the wall clock of its own `timeZone`. */
      date: localDateOf(start, rest.timeZone),
      startTime: localTimeOf(start, rest.timeZone),
      streetAddress: streetAddress ?? "",
    };
  });

/** An RCQ's entry on the Wizards event locator. */
export type Listing = z.infer<typeof listingSchema>;

const searchPageSchema = z.object({
  page: z.number(),
  pageSize: z.number(),
  totalResults: z.number(),
  results: z.array(listingSchema),
});

const storeSchema = z.object({
  id: z.int().positive(),
  name: z.string().trim().min(1),
  city: z.string().trim().min(1),
  state: z.string().trim().min(1),
  address: z.string(),
  postalAddress: z.string().optional(),
});

/** A store's record on the locator. */
export type Store = z.infer<typeof storeSchema>;

export type Read<Value> =
  | { readonly ok: true; readonly value: Value }
  | { readonly ok: false; readonly message: string };

function problems(error: z.ZodError): string {
  return error.issues
    .map((issue) =>
      issue.path.length === 0 ? issue.message : `${issue.path.join(".")}: ${issue.message}`,
    )
    .join("; ");
}

/** The Listings on one page of a search; a page past the end has none. */
export function parseSearchPage(raw: unknown): Read<Listing[]> {
  const parsed = searchPageSchema.safeParse(raw);
  return parsed.success
    ? { ok: true, value: parsed.data.results }
    : { ok: false, message: `the search response has the wrong shape: ${problems(parsed.error)}` };
}

export function parseStore(raw: unknown): Read<Store> {
  const parsed = storeSchema.safeParse(raw);
  return parsed.success
    ? { ok: true, value: parsed.data }
    : { ok: false, message: `the store record has the wrong shape: ${problems(parsed.error)}` };
}

/**
 * Every centre's Listings as one list, each once, in date order. No Listing at all is a failure:
 * Oklahoma always has some, so it means the search or its tag has changed.
 */
export function mergeListings(pages: readonly (readonly Listing[])[]): Read<Listing[]> {
  const byEvent = new Map(pages.flat().map((listing) => [listing.eventId, listing]));
  if (byEvent.size === 0) {
    return {
      ok: false,
      message: `the search returned no RCQ Listings from any centre (tag ${RCQ_TAG})`,
    };
  }
  const merged = [...byEvent.values()].toSorted(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.startTime.localeCompare(b.startTime) ||
      a.eventId - b.eventId,
  );
  return { ok: true, value: merged };
}
