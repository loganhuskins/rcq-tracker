# Adding events

Every event on the page comes from one file, `src/features/schedule/schedule-data.ts`. It is validated when the site builds (`src/features/schedule/schedule-schema.ts`), so a mistake fails `pnpm check` with a message naming the entry. Terms: `GLOSSARY.md`.

The usual source is the owner pasting a season's Discord post, or screenshots of the Wizards event locator, into an agent session.

## Before adding anything

Confirm each fact, and say which ones you could not confirm instead of filling them in.

- **Date, start time and format**: from the organiser's post, the Wizards event locator or the owner. Check that the weekday matches the date.
- **Venue name and address**: from the store's own site or the Wizards event locator (both are the store's own listing), not from a directory site. A nickname such as "5oz" is not a venue name; find the store.
- **Fee, end time, event link**: only when a source states them. Leave an unknown one out.
- **A required fact you cannot confirm** (date, start time, format, the venue's address): do not add the entry. Tell the owner what is missing and ask.
- Never guess, and never copy a value from another event at the same venue unless the source says so.
- **Premium store** (a venue's `premium: true`): only from the store's own Wizards event locator record (its `isPremium` flag) or from the owner. Never infer it from the store's size, its other events or what an RCQ there awards; when unsure, leave it out (it defaults to not premium) and ask. Say in the comment above `venues` when you read it.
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
     // premium: true, // only when Wizards' event locator (isPremium) or the owner says so
   }
   ```

2. Add the RCQ to `rcqs`, naming its venue by id:

   ```ts
   {
     id: "mana-refuge-2026-12-19", // <venue id>-<date>; add -2 for a second RCQ there that day
     round: "round-3",
     date: "2026-12-19",
     startTime: "13:00", // 24-hour, the venue's local time
     // endTime: "21:00", // only when known; the calendar entry otherwise lasts 8 hours
     venue: "mana-refuge",
     format: "Standard", // Standard, Pioneer, Modern, Limited or Team Limited
     // fee: 25, // dollars; leave out when unknown
     // link: "https://example.com/event", // only when the event has its own page
   }
   ```

   An RCQ lists no Invite count: the schedule cannot confirm one per event. Sealed and Draft RCQs are entered as `Limited`. The date must fall inside the Round's dates. An id never changes once published, even when the RCQ moves to another date: it is the event's identity in calendars people have already imported.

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
