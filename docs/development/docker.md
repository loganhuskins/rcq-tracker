# Docker and deployment

The production image is built by `deploy/Dockerfile` (multi-stage, `node:26-slim`, Next.js standalone output) and run by `deploy/compose.yaml`. Development, tests and CI need neither 1Password nor a running container.

Every deploy file lives in `deploy/`, but the build context is the repo root: `docker build --file deploy/Dockerfile .`. BuildKit reads the ignore rules from `deploy/Dockerfile.dockerignore` because it sits next to the Dockerfile and carries its name. The compose commands below run from the repo root with `export COMPOSE_FILE=deploy/compose.yaml` (or `-f deploy/compose.yaml` on each command). Compose then treats `deploy/` as the project directory, so it reads a `.env` file for `${VAR}` substitution from `deploy/`; pass `--env-file .env` to use one at the root.

## What the image holds

- Next.js standalone server (`server.js`, `.next/static`) with its own traced dependencies, `drizzle/` migrations, and for the migrate step only `scripts/migrate.ts`, `scripts/load-config.ts`, `src/lib/checkout-ports.ts`, `src/lib/db.ts`, `src/lib/env.ts`, `src/lib/error-message.ts`, `src/lib/worktree-ports.ts` and the packages they need: `drizzle-orm`, `better-sqlite3`, `zod` and their dependencies (the `migrate-deps` stage in `deploy/Dockerfile` picks them out of a production install). No test files, `.env` files, credentials, test data or dev dependencies (`deploy/Dockerfile.dockerignore` keeps them out of the build context). This halves the image (about 1.0 GB to 0.5 GB). If `scripts/migrate.ts` or those `src/lib/` files import something new, add the file to the `COPY` line and the package to `ROOTS` in `deploy/Dockerfile`; `pnpm check:container` fails if you forget.
- Runs as the non-root `node` user. `/data` is owned by that user and is the volume mount point.
- `HEALTHCHECK` calls `GET /api/health` on the container's `PORT`.
- Configuration comes only from env: `NODE_ENV=production`, `PORT` (default 3000) and `DATABASE_PATH` (default `/data/app.db`). Override them at run time.

## Run locally with compose

```sh
docker compose up --build         # migrate, then the App on http://localhost:3000
docker compose down               # stop; the named volume `data` keeps your Tasks
docker compose down --volumes     # stop and delete the data
```

- `migrate` is a one-off service using the same image (`node scripts/migrate.ts`). `app` starts only after it exits successfully (`service_completed_successfully`), so the App never runs on an unmigrated database. Migrations are idempotent, so re-running them against an existing volume is safe.
- `app` has `init: true` so SIGTERM reaches Node. Next.js exits 143 on SIGTERM after closing its server; `docker compose stop` takes well under a second.
- Set `PORT` to use another host and container port, e.g. `PORT=3100 docker compose up`.

## Check the container

```sh
pnpm check:container      # scripts/check-container.sh; needs Docker, curl and the Playwright browser
```

The script runs the deployment shape end to end, in its own compose project (`app-container-check`, its own image tag, volume and a free port) that it removes on exit:

1. `docker compose up --build --wait` on a fresh volume: migrate runs, the App starts and reports healthy.
2. The e2e suite against it: `E2E_BASE_URL=<url> E2E_RESET_DATA=1 pnpm test:e2e`.
3. Writes a marker row to its own `container_check` table, recreates the containers keeping the volume (migrate runs again on the persisted data), and asserts the row is still there. It touches no feature's table, so it keeps working after the Example feature is removed.

To run the suite against a container you started yourself, set only the base URL: `E2E_BASE_URL=http://localhost:3000 pnpm test:e2e`. The suite creates its own Tasks and works with any existing data. Its empty-state check needs an empty list, so it deletes every Task only when `E2E_RESET_DATA=1` is set; otherwise it skips itself when Tasks exist. Set that only for data you can lose. The suite's own server (no `E2E_BASE_URL`) sets it automatically, because its database is thrown away each run. That is how the empty state is checked at both the desktop and the mobile viewport.

The check is not in CI. The `docker` job only builds the image, with no Node, pnpm or Playwright set up; adding the check would mean installing dependencies and a browser there too, roughly doubling that job, for a path the release workflow's image already shares. Run it locally before changing `deploy/Dockerfile`, `deploy/Dockerfile.dockerignore`, `deploy/compose.yaml` or `scripts/migrate.ts`.

## Release the image

Releases are automatic: see `releasing.md`. Every green push to `main` publishes `ghcr.io/<owner>/<repo>:sha-<short>`, and a PR labelled `release:*` also publishes `1.2.3`, `1.2` and `1`. The run summary prints the digest.

## Pin an image in an external deployment

An external compose file references a Release by exact tag or digest, never `latest` and never a `sha-<short>` image, which cleanup deletes after three more merges: `image: ghcr.io/<owner>/<repo>:1.2.3` or `image: ghcr.io/<owner>/<repo>@sha256:<digest>`. The digest is in the release run summary, or from `docker buildx imagetools inspect ghcr.io/<owner>/<repo>:1.2.3`. A digest is immutable; a tag is easier to read. Keep the `migrate` plus `app` shape from `deploy/compose.yaml`, with `image:` instead of `build:`. For example, `migrate` and `app` share one pinned image:

```yaml
x-image: &image ghcr.io/<owner>/<repo>@sha256:<digest>
services:
  migrate:
    image: *image
    command: ["node", "scripts/migrate.ts"]
    volumes: [data:/data]
  app:
    image: *image
    init: true
    depends_on:
      migrate: { condition: service_completed_successfully }
    ports: ["3000:3000"]
    volumes: [data:/data]
volumes:
  data:
```

Check `deploy/compose.yaml` for the exact `migrate` command and environment, and copy them.

## Back up and restore SQLite

Never copy a live WAL database file: the data may sit in `-wal`. Use SQLite's online backup, which is consistent while the App runs. The image has no `sqlite3` CLI, but it has better-sqlite3:

```sh
docker compose exec app node -e "
const Database = require('better-sqlite3');
new Database(process.env.DATABASE_PATH, { readonly: true })
  .backup('/data/backup.db').then(() => console.log('backup ok'));
"
docker compose cp app:/data/backup.db ./backup.db
```

`VACUUM INTO '/data/backup.db'` (through `sqlite3` or better-sqlite3's `exec`) works as well.

Restore with the App stopped, and remove the old `-wal` and `-shm` files so they are not replayed over the restored file:

```sh
docker compose stop app
docker compose cp ./backup.db app:/data/restore.db   # works on a stopped container
docker compose run --rm --no-deps --user root --entrypoint sh app -c \
  'mv /data/restore.db /data/app.db && chown node:node /data/app.db && rm -f /data/app.db-wal /data/app.db-shm'
docker compose up -d
```

## Secrets with 1Password

The App has no secrets today beyond configuration, but production secrets must never touch disk or git. `deploy/secrets.op.env` is a committed template of `op://` references. Resolve it at deploy time with the 1Password CLI, which injects values into the process environment only:

```sh
op run --env-file=deploy/secrets.op.env -- docker compose up -d
```

Compose substitutes `${VAR}` from that environment (see `deploy/compose.yaml`). Add a line to `deploy/secrets.op.env` and a matching `environment:` entry in `deploy/compose.yaml` for each new secret. Nothing in development, tests or CI calls `op`.
