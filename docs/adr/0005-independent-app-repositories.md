# Independent App repositories

Each App is its own repository generated from the Template, not a package in a monorepo. It deploys on its own schedule. A Server App owns its database, schema, migrations, backups and container image, and no Server App shares a database with another; a Static App has none of these (ADR 0007). Apps do not sync changes back from the Template after generation: an improvement to the Template reaches existing Apps only by hand.
