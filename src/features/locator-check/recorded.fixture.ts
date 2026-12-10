import { readFileSync } from "node:fs";

/** The centres whose search responses were recorded on 2026-12-09, trimmed to the fields kept here. */
export const recordedCentres = ["okc", "tulsa", "lawton", "panhandle", "south-east", "north-west"];

function recorded(name: string): unknown {
  const file = new URL(`./fixtures/2026-12-09/${name}.json`, import.meta.url);
  const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
  return parsed;
}

/** One centre's recorded search response, as the API sent it. */
export function recordedSearch(centre: string): unknown {
  return recorded(`search-${centre}`);
}

/** The recorded store records of every store in the recorded searches, as the API sent them. */
export function recordedStores(): unknown[] {
  const stores = recorded("stores");
  if (!Array.isArray(stores)) throw new Error("stores.json is not a list");
  return stores;
}
