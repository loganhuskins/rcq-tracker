# Oklahoma RCQ Circuit

A public schedule of local Magic: The Gathering RCQs, mainly in Oklahoma, with the US national events they sit beside. This repo is an App generated from the Template.

## Language

### Schedule

**RCQ**:
A Regional Championship Qualifier: one local tournament at a venue on a date, whose top finishers earn Invites.
_Avoid_: Qualifier, local event

**Round**:
A dated stretch of a season in which every RCQ feeds the same Regional Championships, labelled like "2026–27 · Round 3".
_Avoid_: Cycle, qualifying window

**Displayed round**:
The earliest Round that has not ended, which may not have started yet; the only Round the schedule shows.
_Avoid_: Active round, current round

**Invite**:
A place at a Regional Championship earned at an RCQ. An RCQ awards one, or two when the organiser or the owner says so; the list marks only two ("2 invites"), and the details and calendar entry state the count. Official sources call it a qualification.
_Avoid_: Qualification, slot

**Time TBA**:
An RCQ whose start time is not announced. It shows "Time TBA" in place of the time, lists after its day's RCQs that have a time, and goes into a calendar as an all-day event on its date.

**Date not final**:
An RCQ whose organiser has not confirmed its date (`tentative: true` in the data). It shows a "Date not final" badge, and its calendar entry is marked tentative; it sorts, selects and exports like any other RCQ.

**Regional Championship (RC)**:
A US tournament that Invites lead to.
_Avoid_: Regional, destination

**Relevant RC**:
An RC that the Displayed round's Invites are for. The RCQ card names the upcoming ones ("Qualifies for Louisville, KY and Richmond, VA"), and the RC card lists the visible RCs grouped by the Round that feeds them, marking the Displayed round's group "these RCQs".

**Spotlight**:
A US Magic Spotlight Series event.

**National event**:
An RC or a Spotlight.

**Later RCQs**:
The upcoming RCQs after the first 8, listed behind a "Later RCQs" disclosure that is closed until the visitor opens it; selecting events opens it, so every upcoming RCQ is in view.

**Past event**:
An RCQ of the Displayed round whose local calendar day has ended.

**Listing**:
An RCQ's entry on the Wizards event locator, which its store writes. An RCQ's link opens its Listing when it has one.

**Locator check**:
The weekly comparison of Listings against the schedule. It reports what differs as a GitHub issue and never edits the schedule.

### Template

**Template**:
This repository: the shared starting point that Apps are generated from.
_Avoid_: Boilerplate, starter, scaffold

**App**:
A repository generated from the Template that deploys on its own. A Server App also owns its own database.
_Avoid_: Project, service, instance

**Profile**:
The shape an App takes at setup, Static or Server; chosen once and never changed. A Static App is a prerendered site with no runtime backend; a Server App is the Template as it stands, with a database and a container image.
_Avoid_: Mode, flavour, variant, template

**Example feature**:
The small demo inside the Template that proves the stack works end to end and that every App removes.
_Avoid_: Sample app, demo feature

**Task**:
The Example feature's one domain object: an item on a to-do list that is either open or done.
_Avoid_: Todo, item, bookmark

**Integration checkout**:
The main clone of a repository, kept on `main`, where finished work is integrated; feature work happens in worktrees instead.
_Avoid_: Main worktree, primary checkout

**Release**:
A versioned, published image of a Server App (a Static App has no Releases), with a semver tag and release notes. Publishing a Release makes a version available; it never runs it, so a Release is not a deploy.
