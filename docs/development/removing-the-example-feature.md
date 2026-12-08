# Removing the Example feature

The Example feature (a to-do list of Tasks) proves the Template's stack works. An App deletes it before building its own features. Do this on a branch, in a worktree (`docs/development/worktrees.md`), after `pnpm init:project <name>`. Verified by following these steps on a copy of the Template: `pnpm check:full` passes afterwards, Fallow reports no findings, and the new migration drops the `tasks` table.

1. Delete the feature, its tests and its UI primitives.

   ```sh
   rm -r src/features e2e/tasks.spec.ts src/components/ui/input.tsx
   ```

   `src/features/tasks/` holds the feature and its unit and integration tests. `src/components/ui/input.tsx` is used only by the feature; Fallow flags it as an unused file otherwise, and `pnpm dlx shadcn add input` brings it back when you need it. Keep `e2e/health.spec.ts`.

   Then delete `getDatabase` from `src/lib/db.ts`, with its doc comment. The Task store was its only caller, so Fallow reports it as an unused export. Your first feature that needs the connection adds it back, or calls `connectDatabase` and handles the result.

2. Replace the route usage. `src/app/page.tsx` renders the feature (`CreateTaskForm`, `TaskList`); give it your own page, for example:

   ```tsx
   export default function HomePage() {
     return (
       <main className="mx-auto flex max-w-2xl flex-col gap-4 p-4 sm:p-6">
         <h1 className="text-2xl font-semibold">Your App</h1>
       </main>
     );
   }
   ```

   Drop `export const dynamic = "force-dynamic"` unless your page reads the database. In `src/app/loading.tsx`, change the text "Loading tasks..." to something neutral.

3. Remove the schema and generate the migration that drops the table.
   1. Replace the contents of `src/lib/schema.ts` with a single comment line (the `tasks` table and `TASK_STATUSES` go).
   2. Run `pnpm db:generate`. It writes `drizzle/0001_<name>.sql` (a single `DROP TABLE` for `tasks`) and its snapshot. Keep the committed `0000` migration: history stays reproducible, and databases that already ran it need the drop.
   3. Delete `src/lib/schema.ts`. Oxlint rejects an empty file and Fallow flags it as unused once nothing imports it. Recreate it with your first table; `config/drizzle.config.ts` points at it, so `pnpm db:generate` fails until it exists.
   4. Run `pnpm format`: the generated migration files are not formatted, and `pnpm format:check` fails on them.

4. Update the documents that describe the feature.
   - `README.md`: delete the "Example feature" section. In "Tests and health", delete the two sentences about the empty-state check: ", and the empty-state check runs at both" and "The empty-state check deletes Tasks only when `E2E_RESET_DATA=1`; see `docs/development/docker.md`."
   - `AGENTS.md`: delete the `src/features/tasks/` bullet under code organisation.
   - `docs/development/docker.md`: in the paragraph on running the suite against a container you started yourself, keep the first sentence and delete the rest (it describes the Tasks and the empty-state check).
   - `playwright.config.ts`: change the comment "Tasks share one database, so tests run one at a time" to "Tests share one database, so they run one at a time".
   - `GLOSSARY.md`, the first line of `AGENTS.md` and an example in `docs/development/coding-standards.md` still use Task and Example feature as vocabulary. They do no harm; replace them with your App's terms as you write its glossary.

5. Run the gate and commit.

   ```sh
   pnpm check:full
   ```

   Fix any finding in the code; do not add Fallow ignores. Commit the deletions, the new migration and its snapshot together.

What stays: the database layer (`src/lib/db.ts`, `scripts/migrate.ts`), the health check, `src/lib/env.ts`, Zod, and the e2e harness; they are the App's foundation, and `e2e/health.spec.ts` keeps the e2e suite and Playwright config exercised.
