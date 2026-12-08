# SQLite with Drizzle, on better-sqlite3

This applies to Server Apps; a Static App has no database (ADR 0007). Each Server App keeps its data in one SQLite file, accessed through Drizzle ORM and migrated with Drizzle Kit. Drizzle is the fixed choice, and the driver follows from it. We preferred Node's built-in `node:sqlite`, but stable Drizzle (0.45.x) has no driver for it: only the 1.0 prerelease does, and Node still marks `node:sqlite` as a release candidate. So we use `better-sqlite3`, which stable Drizzle supports. It ships prebuilt binaries for glibc and musl, so the Docker image installs it without compiling.

## Consequences

- `better-sqlite3` is listed in Next.js `serverExternalPackages`, and the deploy-time migrate step needs production `node_modules` in the image alongside the standalone server.
- Revisit `node:sqlite` once Drizzle 1.0 is stable.
