# syntax=docker/dockerfile:1
# Build from the repo root: docker build -f deploy/Dockerfile . (BuildKit reads deploy/Dockerfile.dockerignore).
# Production image: Next.js standalone output plus a minimal dependency set for the migrate step.
ARG NODE_VERSION=26.13.1
ARG PNPM_VERSION=12.23.0

FROM node:${NODE_VERSION}-slim AS base
ARG PNPM_VERSION
RUN npm install --global pnpm@${PNPM_VERSION}
WORKDIR /app

# All dependencies, for the build.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm build

# Only what scripts/migrate.ts needs at run time. Install the production dependencies in a flat
# node_modules, then keep just the packages that scripts/migrate.ts and the src/lib/ files it imports
# use (drizzle-orm, better-sqlite3, zod) and their own dependencies. The standalone server brings
# its own traced dependencies. When migrate.ts starts importing another package, add it to ROOTS.
FROM base AS migrate-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod --config.node-linker=hoisted
RUN node --input-type=module <<'NODE'
import { cpSync, readFileSync } from "node:fs";
const ROOTS = ["better-sqlite3", "drizzle-orm", "zod"];
const keep = new Set();
const queue = [...ROOTS];
for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
  if (keep.has(name)) continue;
  keep.add(name);
  const manifest = JSON.parse(readFileSync(`node_modules/${name}/package.json`, "utf8"));
  queue.push(...Object.keys(manifest.dependencies ?? {}));
}
for (const name of keep) {
  cpSync(`node_modules/${name}`, `/migrate/node_modules/${name}`, { recursive: true });
}
console.log(`migrate dependencies: ${[...keep].sort().join(", ")}`);
NODE

FROM node:${NODE_VERSION}-slim AS runner
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    DATABASE_PATH=/data/app.db
WORKDIR /app

# Mount a volume here; it is created owned by the non-root user so a new named volume is writable.
RUN mkdir /data && chown node:node /data

COPY --from=migrate-deps --chown=node:node /migrate/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
# The migrate service runs `node scripts/migrate.ts` from this same image. Copy only the files
# it imports, so no *.test.ts and none of the App's other code lands in the image.
COPY --chown=node:node drizzle ./drizzle
COPY --chown=node:node src/lib/checkout-ports.ts src/lib/db.ts src/lib/env.ts src/lib/error-message.ts src/lib/worktree-ports.ts ./src/lib/
COPY --chown=node:node scripts/migrate.ts scripts/load-config.ts ./scripts/

USER node
EXPOSE 3000
VOLUME /data

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/api/health`,{signal:AbortSignal.timeout(4000)}).then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]

CMD ["node", "server.js"]
