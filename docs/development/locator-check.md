# Locator check

The Locator check compares the Wizards event locator's RCQ Listings with the schedule in `src/features/schedule/schedule-data.ts` and reports what differs as a GitHub issue assigned to the owner. It never edits the schedule, opens a pull request or merges anything. Terms: `GLOSSARY.md`.

## When it runs

`.github/workflows/locator-check.yml` runs it on Mondays at 13:00 UTC, and on demand (Actions → Locator check → Run workflow, or `gh workflow run locator-check.yml`).

GitHub disables a scheduled workflow after 60 days without repository activity. It emails the owner first; re-enable it on the workflow's page under Actions.

## Running it locally

```sh
pnpm locator:check
```

This reads the live API, prints the findings (or "no findings") and exits 0. It touches nothing on GitHub. It exits 1, naming the cause, when the check could not compare.

`--report` also opens and closes the check's issues through `gh`; only the workflow passes it. `--run-link <url>` is the link a failure issue gives.

The live call is not part of `pnpm check` or `pnpm check:full`. The unit tests in `src/features/locator-check/` are; they read the responses recorded on 2026-12-09 in `fixtures/2026-12-09/` (trimmed to the fields the check reads, with the stores' contact details removed) and a copy of the schedule as it stood that day, so adding a real RCQ changes no test.

## What it compares

Only RCQs and Listings dated today or later (Central). The search runs from today to 120 days ahead, whatever Rounds the data holds; an RCQ dated later than that is not compared until it comes within reach.

- An RCQ whose `link` is a locator link matches the Listing with that `eventId`.
- Any other RCQ matches a Listing from its venue's `locatorStoreId` on the same local date (the Listing's start in its own timezone). The start time is not part of the match.
- Two Listings that could be one RCQ's are reported as ambiguous and neither is matched. When a venue has two RCQs without locator links on one day, the first is reported as ambiguous and the second is not compared; link them by hand.
- Only a Listing whose status is `Scheduled` can match or be reported as an RCQ the site lacks.

## What it reports

| Finding                   | Meaning                                                                                                                                                 | The issue gives                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Listing found             | An RCQ without a link now has a Listing. An RCQ whose link goes elsewhere (a Melee page) keeps it.                                                      | The `link: locatorLink(…)` line                                  |
| Difference                | A matched RCQ's date, start time, fee or format differs, or the Listing has a start time or fee the site lacks. A Listing cost of 0 means "not stated". | The replacement line                                             |
| Listing gone              | A locator-linked RCQ whose Listing is not in the results, or is not `Scheduled`.                                                                        | The RCQ and the event id                                         |
| RCQ the site lacks        | An unmatched Listing from an Oklahoma store, or from a venue on the site. Other out-of-state stores are ignored.                                        | A draft `rcqs` entry, and a draft `venues` entry for a new store |
| Outside the listed Rounds | The same, dated in no Round the data holds.                                                                                                             | The draft, without a Round                                       |
| Probable match            | An Oklahoma store that is no venue's lists an RCQ in the city, on the date, of an RCQ whose venue has no `locatorStoreId`.                              | The `locatorStoreId` line for the venue                          |
| Ambiguous                 | Two or more Listings could be the RCQ's, so none is matched.                                                                                            | The event ids                                                    |

`STANDARD`, `PIONEER` and `MODERN` map to the site's formats, and sealed and draft formats to `Limited`. Any other format is shown as the locator gives it, with no line to paste. `invites` is never drafted.

Every line in an issue is the locator's claim. Confirm it as `docs/development/adding-events.md` requires before using it. There is no way to mute a finding: fix the schedule, or ask the store to fix its Listing.

## The issues

- A findings issue is titled with the run date, labelled `locator-check` and assigned to the owner. Its body ends with a hidden fingerprint of the findings.
- A run with no findings opens nothing and closes the open findings issue with a comment.
- A run with the same findings as the open issue does nothing.
- A run with different findings opens a new issue and closes the older one with a link to it.
- A run that cannot compare (a failed or non-200 request, a response of the wrong shape, or no Listing at all from any centre) fails, opens a "Locator check is failing" issue labelled `locator-check-failing` with the cause and a link to the run, and closes the previous failure issue. The next run that succeeds closes it.
- Findings issues and failure issues never close each other.

The workflow creates both labels when they are missing.

## The API

The API is public and undocumented, so every response is treated as untrusted and parsed (`src/features/locator-check/listings.ts`). Read 2026-12-09:

- Search: `https://api.tabletop.wizards.com/event-reservations-service/events/search?lat=<lat>&lng=<lng>&maxMeters=160000&pageSize=100&page=<n>&startDate=<ISO>&endDate=<ISO>&tag=regional_championship_qualifier`.
- `tag=regional_championship_qualifier` filters on the server, and every RCQ Listing carries the tag. The free-text `name` is not used to match.
- `maxMeters` is capped at about 160 km, so one search cannot cover Oklahoma. The check searches from six centres and merges the results by `eventId`: Oklahoma City (35.47, -97.52), Tulsa (36.15, -95.99), Lawton (34.6, -98.4), the panhandle (36.6, -101.5), the south-east (34.2, -95.5) and the north-west (36.4, -98.9).
- The response is `{ page, pageSize, totalResults, results }`. A page past the end has empty `results`; the check reads pages until it gets one.
- A result carries `eventId`, `organizationId`, `status` (`"Scheduled"`), `name`, `cost` (cents; 0 when the store entered no price), `format` (`STANDARD`, `SEALED_DECK`, …), `startDatetime` (UTC), `timeZone` (IANA) and `streetAddress`.
- A store's record is at `…/event-reservations-service/organizations/<organizationId>` and carries `name`, `city`, `state`, `address` and `postalAddress`. A venue's `locatorStoreId` is this `organizationId`.

When the API changes shape, the run fails and its issue names the field. Fix the schema in `listings.ts`, record new responses beside the old ones, and update the tests.
