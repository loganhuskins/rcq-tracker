import { describe, expect, it } from "vitest";
import {
  mergeListings,
  parseSearchPage,
  parseStore,
  searchCentres,
  searchUrl,
  searchWindow,
  storeUrl,
  type Listing,
} from "./listings.ts";
import { recordedCentres, recordedSearch, recordedStores } from "./recorded.fixture.ts";

/** A search response with one result, the recorded 5oz Knights Listing with `overrides` applied. */
function pageWith(overrides: object): unknown {
  return {
    page: 0,
    pageSize: 100,
    totalResults: 1,
    results: [
      {
        eventId: 12464394,
        organizationId: 15655,
        status: "Scheduled",
        name: "RCQ | 2026-27 Round 3 5oz Knights",
        cost: 2500,
        format: "STANDARD",
        startDatetime: "2026-12-13T19:00:00.0000000Z",
        timeZone: "America/Chicago",
        streetAddress: "121 W Main St",
        ...overrides,
      },
    ],
  };
}

function listingsOf(raw: unknown): Listing[] {
  const page = parseSearchPage(raw);
  if (!page.ok) throw new Error(page.message);
  return page.value;
}

function messageOf(raw: unknown): string {
  const page = parseSearchPage(raw);
  if (page.ok) throw new Error("expected the response to be rejected");
  return page.message;
}

describe("parseSearchPage", () => {
  it("reads a recorded response into Listings dated in their own zone", () => {
    expect(listingsOf(recordedSearch("north-west"))).toEqual([
      {
        eventId: 12464394,
        storeId: 15655,
        status: "Scheduled",
        name: "RCQ | 2026-27 Round 3 5oz Knights",
        cost: 2500,
        format: "STANDARD",
        date: "2026-12-13",
        startTime: "13:00",
        timeZone: "America/Chicago",
        streetAddress: "121 W Main St",
      },
    ]);
  });

  it("reads 2027-01-17T17:00Z in America/Chicago as 2027-01-17 11:00, whatever the machine's zone", () => {
    expect(process.env["TZ"]).toBe("Asia/Tokyo");
    const [listing] = listingsOf(pageWith({ startDatetime: "2027-01-17T17:00:00.0000000Z" }));
    expect([listing?.date, listing?.startTime]).toEqual(["2027-01-17", "11:00"]);
  });

  it("dates a Listing that starts after midnight UTC on the local day before", () => {
    const [listing] = listingsOf(pageWith({ startDatetime: "2027-01-17T01:30:00Z" }));
    expect([listing?.date, listing?.startTime]).toEqual(["2027-01-16", "19:30"]);
  });

  it("reads a page past the end as no Listings", () => {
    expect(listingsOf({ page: 1, pageSize: 100, totalResults: 4, results: [] })).toEqual([]);
  });

  it.each([
    ["not an object", "<html>Bad gateway</html>", "search response"],
    ["no results list", { page: 0, pageSize: 100, totalResults: 0 }, "results"],
    ["a result with no eventId", pageWith({ eventId: undefined }), "results.0.eventId"],
    ["a start that is not a time", pageWith({ startDatetime: "soon" }), "results.0.startDatetime"],
    ["a zone that is not IANA", pageWith({ timeZone: "Central" }), "results.0.timeZone"],
    ["a cost that is not a number", pageWith({ cost: "$25" }), "results.0.cost"],
  ])("rejects %s, naming what is wrong", (_name, raw, named) => {
    expect(messageOf(raw)).toContain(named);
  });
});

describe("mergeListings", () => {
  const pages = recordedCentres.map((centre) => listingsOf(recordedSearch(centre)));

  it("merges the centres' Listings by eventId, in date order", () => {
    const merged = mergeListings(pages);
    if (!merged.ok) throw new Error(merged.message);
    expect(pages.flat()).toHaveLength(16);
    expect(merged.value.map((listing) => [listing.eventId, listing.date])).toEqual([
      [12427391, "2026-12-12"],
      [12410186, "2026-12-13"],
      [12464394, "2026-12-13"],
      [12321951, "2026-12-19"],
      [12400163, "2026-12-19"],
      [12347297, "2027-01-16"],
      [12400522, "2027-01-16"],
      [12410198, "2027-01-17"],
      [12410187, "2027-01-31"],
      [12347439, "2027-02-20"],
      [12400555, "2027-02-20"],
    ]);
  });

  it("fails when every centre returned nothing, instead of reading it as no findings", () => {
    const merged = mergeListings([[], [], []]);
    expect(merged.ok ? "" : merged.message).toContain("no RCQ Listings from any centre");
  });
});

describe("parseStore", () => {
  it("reads a recorded store record", () => {
    expect(recordedStores().map((raw) => parseStore(raw))).toContainEqual({
      ok: true,
      value: {
        id: 23469,
        name: "The Mana Refuge",
        city: "Lawton",
        state: "OK",
        address: "1421 NW Great Plains Blvd",
        postalAddress: "1421 NW Great Plains Blvd, Lawton, OK, 73505-2843, United States",
      },
    });
  });

  it("rejects a record with no state, naming it", () => {
    const result = parseStore({ id: 1, name: "A store", city: "Tulsa", address: "1 Main St" });
    expect(result.ok ? "" : result.message).toContain("state");
  });
});

describe("the search", () => {
  it("covers Oklahoma from six centres", () => {
    expect(searchCentres.map((centre) => centre.name)).toEqual([
      "Oklahoma City",
      "Tulsa",
      "Lawton",
      "the panhandle",
      "the south-east",
      "the north-west",
    ]);
  });

  it("runs from the start of today in Central to 120 days ahead", () => {
    const { from, to } = searchWindow("2026-12-09");
    expect(from.toISOString()).toBe("2026-12-09T06:00:00.000Z");
    // 2027-04-08 is in daylight time.
    expect(to.toISOString()).toBe("2027-04-08T05:00:00.000Z");
  });

  it("asks one centre for one page of tagged RCQ Listings", () => {
    const tulsa = { name: "Tulsa", lat: 36.15, lng: -95.99 };
    expect(searchUrl(tulsa, 2, searchWindow("2026-12-09"))).toBe(
      "https://api.tabletop.wizards.com/event-reservations-service/events/search?lat=36.15&lng=-95.99&maxMeters=160000&pageSize=100&page=2&startDate=2026-12-09T06%3A00%3A00.000Z&endDate=2027-04-08T05%3A00%3A00.000Z&tag=regional_championship_qualifier",
    );
  });

  it("names a store's record", () => {
    expect(storeUrl(23469)).toBe(
      "https://api.tabletop.wizards.com/event-reservations-service/organizations/23469",
    );
  });
});
