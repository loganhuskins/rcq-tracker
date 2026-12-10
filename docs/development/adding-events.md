# Adding events

Every event on the page comes from one file, `src/features/schedule/schedule-data.ts`. It is validated when the site builds (`src/features/schedule/schedule-schema.ts`), so a mistake fails `pnpm check` with a message naming the entry. Terms: `GLOSSARY.md`.

The usual source is the owner pasting a season's Discord post, or screenshots of the Wizards event locator, into an agent session.

## Before adding anything

Confirm each fact, and say which ones you could not confirm instead of filling them in.

- **Date and format**: from the organiser's post, the Wizards event locator or the owner. Check that the weekday matches the date.
- **Start time**: from the same sources. When a source gives the date but no time yet, leave `startTime` out (and `endTime` with it): the page shows "Time TBA" and the calendar entry lasts all day. Add the time once it is announced.
- **A date that is not final** (the source calls it tentative, "TBC" or subject to change): add the RCQ with `tentative: true`, and remove the line once the date is confirmed. Do not use it for a date you merely could not confirm; ask instead.
- **Venue name and address**: from the store's own site or the Wizards event locator (both are the store's own listing), not from a directory site. A nickname such as "5oz" is not a venue name; find the store.
- **Fee, end time, event link**: only when a source states them. Leave an unknown one out.
- **Event link**: the store's registration page (Melee, for example) when the source gives one. Otherwise the RCQ's Wizards event locator listing: find its `eventId` in the locator's public API (`https://api.tabletop.wizards.com/event-reservations-service/events/search?lat=<lat>&lng=<lng>&maxMeters=120000&pageSize=100&page=0&startDate=<ISO>&endDate=<ISO>&tag=regional_championship_qualifier`; the `tag` parameter keeps only RCQs; match on the store, date and start time) and write `link: locatorLink("<venue id>", <eventId>)`. An RCQ the locator does not list has no link; the weekly Locator check (`docs/development/locator-check.md`) opens an issue when its Listing appears.
- **A required fact you cannot confirm** (date, format, the venue's address): do not add the entry. Tell the owner what is missing and ask.
- Never guess, and never copy a value from another event at the same venue unless the source says so.
- **Invites** (an RCQ's `invites: 2`): only from the organiser's post (the count it gives for that RCQ) or from the owner. Never infer them from the store, its other RCQs or its Wizards status; when the source gives no count, leave it out (it defaults to 1) and ask. Say in the comment above `rcqs` where the count came from.
- **Timezone**: Central (`America/Chicago`) unless the venue is elsewhere.

## An RCQ

The Locator check's issues draft these entries from the locator's Listings. A draft is the locator's claim: confirm it as above before pasting it.

1. If the venue is not in `venues`, add it once:

   ```ts
   {
     id: "mana-refuge", // lowercase words joined by hyphens
     name: "The Mana Refuge",
     city: "Lawton",
     state: "OK",
     address: "1421 NW Great Plains Blvd, Lawton, OK 73505",
     // locatorStoreId: 23469, // the store's `organizationId` in the locator's API, when the locator has the store
     // timezone: "America/Denver", // only when not Central; a canonical IANA name
   }
   ```

2. Add the RCQ to `rcqs`, naming its venue by id:

   ```ts
   {
     id: "mana-refuge-2026-12-19", // <venue id>-<date>; add -2 for a second RCQ there that day
     round: "round-3",
     date: "2026-12-19",
     startTime: "13:00", // 24-hour, the venue's local time; leave out while not announced (Time TBA)
     // endTime: "21:00", // only when known, and only with a startTime; the calendar entry otherwise lasts 8 hours
     // tentative: true, // only while the source says the date is not final
     venue: "mana-refuge",
     format: "Standard", // Standard, Pioneer, Modern, Limited or Team Limited
     // fee: 25, // dollars; leave out when unknown
     // invites: 2, // only when the organiser's post or the owner says so; leave out for 1
     // link: "https://example.com/event", // only when the event has its own page
   }
   ```

   Sealed and Draft RCQs are entered as `Limited`. The date must fall inside the Round's dates. An id never changes once published, even when the RCQ moves to another date: it is the event's identity in calendars people have already imported.

3. To change or cancel an RCQ, edit or delete its entry.

## A Round

Add it to `rounds`:

```ts
{
  id: "round-4", // what an RCQ's `round` names; for a later season use e.g. "2027-28-round-1"
  label: "2026–27 · Round 4", // shown on the page
  startDate: "2027-03-13",
  endDate: "2027-06-06",
  feeds: ["atlanta", "milwaukee"], // ids of the RCs its Invites are for
}
```

The dates and RCs above only show the shape; they are not announced values. Take the dates and the RCs from Wizards' and Star City Games' announcements; where they disagree, say so and ask the owner. An RC is fed by one Round only.

## An RC or a Spotlight

Add it to `rcs` or `spotlights`: `id`, `title` (the city, "Louisville, KY"), `firstDay`, `lastDay`, and `venue`, `format`, `link` and `subtitle` (a Spotlight's name) only when published. Leave out anything unannounced.

## Check and publish

```sh
pnpm check        # fails on bad data, naming the entry
pnpm check:full   # before the pull request
```

The tests in `schedule-data.test.ts` pin the real entries; update them when the real data changes. Then open an issue for the change (`gh issue create`), make its worktree with `scripts/worktree-new <issue> <slug>` (`docs/development/worktrees.md`), and open a pull request that closes the issue. Merging to `main` publishes the site.
