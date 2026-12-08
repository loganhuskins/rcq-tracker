# Profiles are chosen once at setup, by subtraction from a working Server App

An App has a Profile, Static or Server, chosen once through `pnpm init:project` and never changed. The Template stays one working Server App. A Static setup starts from it and removes what a Static App does not need (the database, the Example feature, Docker and Releases), then rewrites scripts, CI and docs to match. We chose subtraction over a second template, or switches for each piece of machinery, so that the Server App is always the one that is built and tested, and a Profile is a tested transformation of it rather than a branch that can rot.

Setup records its choices in one committed file, `config/setup.json`. A repeat with the same choices changes nothing. A repeat with different choices is an error, because setup never converts an established App; converting would need to add back machinery that setup deleted.

## Consequences

- Server is today's App. Its only changes are the setup record and the removal of the Template-only setup machinery (`src/setup/` and the `test:setup` script).
- Every Profile has its own checks, run from a fresh copy of the Template.
- A Profile beyond Static and Server, or a switch for one piece such as Docker alone, is out of scope until a real App needs it.
