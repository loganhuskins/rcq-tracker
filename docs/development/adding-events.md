# Adding events

Every event on the page comes from one file, `src/features/schedule/schedule-data.ts`. It is validated when the site builds (`src/features/schedule/schedule-schema.ts`), so a mistake fails `pnpm check` with a message naming the entry. Terms: `GLOSSARY.md`.

The usual source is the owner pasting a season's Discord post, or screenshots of the Wizards event locator, into an agent session.

## Before adding anything

Confirm each fact, and say which ones you could not confirm instead of filling them in.

- **Date, start time and format**: from the organiser's post, the Wizards event locator or the owner. Check that the weekday matches the date.
- **Venue name and address**: from the store's own site or the Wizards event locator, not from a directory site. A nickname such as "5oz" is not a venue name; find the store.
- **Fee, end time, event link**: only when a source states them. Leave an unknown one out. Never guess, and never copy a value from another event at the same venue unless the source says so.
- **Invites**: `1`, or `2` only when a source confirms the RCQ awards two (a WPN Legendary Store).
- **Timezone**: Central (`America/Chicago`) unless the venue is elsewhere.

## An RCQ

1. If the venue is not in `venues`, add it once:

   ```ts
   {
     id: "mana-refuge", // lowercase words joined by hyphens
     name: "The Mana Refuge",
     city: "Lawton",
     state: "OK",
     address: "1421 NW Great Plains Blvd, Lawton, OK 73505",
     // timezone: "America/Denver", // only when not Central; a canonical IANA name
   }
   ```

2. Add the RCQ to `rcqs`, naming its venue by id:

   ```ts
   {
     id: "mana-refuge-2026-12-19", // <venue id>-<date>
     round: "round-3",
     date: "2026-12-19",
     startTime: "13:00", // 24-hour, the venue's local time
     // endTime: "21:00", // only when known; the calendar entry otherwise lasts 8 hours
     venue: "mana-refuge",
     format: "Standard", // Standard, Pioneer, Modern, Limited or Team Limited
     // fee: 25, // dollars; leave out when unknown
     invites: 1,
     // link: "https://example.com/event", // only when the event has its own page
   }
   ```

   Sealed and Draft RCQs are entered as `Limited`. The date must fall inside the Round's dates. An id never changes once published: it is the event's identity in calendars people have already imported.

3. To change or cancel an RCQ, edit or delete its entry.

## A Round

Add it to `rounds` with its label ("2026–27 · Round 4"), start and end dates, and `feeds`: the ids of the RCs its Invites are for. Take the dates and the RCs from Wizards' and Star City Games' announcements; where they disagree, say so and ask the owner. An RC is fed by one Round only.

## An RC or a Spotlight

Add it to `rcs` or `spotlights`: `id`, `title` (the city, "Louisville, KY"), `firstDay`, `lastDay`, and `venue`, `format`, `link` and `subtitle` (a Spotlight's name) only when published. Leave out anything unannounced.

## Check and publish

```sh
pnpm check        # fails on bad data, naming the entry
pnpm check:full   # before the pull request
```

The tests in `schedule-data.test.ts` pin the real entries; update them when the real data changes. Then open a pull request from a worktree (`docs/development/worktrees.md`). Merging to `main` publishes the site.
