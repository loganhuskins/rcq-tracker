// Sets up a generated App: `pnpm init:project [name] [--profile static|server]
// [--hosting github-pages|static] [--interactive]`. Run once, from the repo root.
// Needs no dependencies; Node runs this TypeScript file directly.
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import {
  APPEND_SUFFIX,
  editPackageJson,
  PAGES_OVERLAY,
  RENAMED_FILES,
  renameInText,
  SETUP_FOLDER,
  SETUP_RECORD_PATH,
  STATIC_DELETED_PATHS,
  STATIC_OVERLAY,
  TEMPLATE_NAME,
} from "../src/lib/init-project.ts";
import {
  DEFAULT_PROFILE,
  parseSetupRecord,
  resolveChoices,
  type Flags,
  type SetupRecord,
} from "../src/lib/setup-choices.ts";

function die(message: string): never {
  console.error(message);
  process.exit(1);
}

let flags: Flags;
try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      profile: { type: "string" },
      hosting: { type: "string" },
      interactive: { type: "boolean", default: false },
    },
  });
  if (positionals.length > 1) die(`Expected one App name, got ${positionals.length}.`);
  flags = {
    name: positionals[0],
    profile: values.profile,
    hosting: values.hosting,
    interactive: values.interactive,
  };
} catch (error) {
  die(
    `${error instanceof Error ? error.message : String(error)}\nUsage: pnpm init:project [name] [--profile static|server] [--hosting github-pages|static] [--interactive]`,
  );
}

let record: SetupRecord | null = null;
if (existsSync(SETUP_RECORD_PATH)) {
  record = parseSetupRecord(readFileSync(SETUP_RECORD_PATH, "utf8"));
  if (record === null) die(`${SETUP_RECORD_PATH} is not a valid setup record.`);
}
const isTerminal = process.stdin.isTTY;

let reader: ReturnType<typeof createInterface> | undefined;
let lines: AsyncIterator<string> | undefined;
const QUESTIONS = {
  name: "App name: ",
  profile: `Profile (static or server) [${DEFAULT_PROFILE}]: `,
  hosting: "Hosting (github-pages or static): ",
} as const;

let resolution = resolveChoices(flags, isTerminal, record);
while (resolution.kind === "ask") {
  const field = resolution.missing;
  reader ??= createInterface({ input: process.stdin });
  lines ??= reader[Symbol.asyncIterator]();
  process.stdout.write(QUESTIONS[field]);
  const next = await lines.next();
  const answer = (next.done ? "" : next.value).trim();
  flags = { ...flags, [field]: field === "profile" && answer === "" ? DEFAULT_PROFILE : answer };
  resolution = resolveChoices(flags, isTerminal, record);
}
reader?.close();
if (resolution.kind === "error") die(resolution.error);
const { choices, unchanged } = resolution;

if (unchanged) {
  console.log(`Already set up as "${choices.name}" (${choices.profile}): nothing to change.`);
  process.exit(0);
}
const isStatic = choices.profile === "static";
const isPages = choices.hosting === "github-pages";
if (isStatic && !existsSync(STATIC_OVERLAY)) {
  die(`${STATIC_OVERLAY} is missing: a Static setup copies its files over the Template.`);
}
if (isPages && !existsSync(PAGES_OVERLAY)) {
  die(`${PAGES_OVERLAY} is missing: a GitHub Pages setup adds its files to the Static App.`);
}

/** Every file in a folder, relative to it. */
function filesIn(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)));
}
const pagesFiles = isPages ? filesIn(PAGES_OVERLAY) : [];
// Text a Pages setup adds to the end of a file, read now because the overlay folders are deleted.
const appended = pagesFiles
  .filter((file) => file.endsWith(APPEND_SUFFIX))
  .map((file) => ({
    path: file.slice(0, -APPEND_SUFFIX.length),
    text: readFileSync(join(PAGES_OVERLAY, file), "utf8"),
  }));
// Every file copied over the Template, with the folder it comes from; a Pages file wins.
const overlaid = new Map<string, string>([
  ...(isStatic
    ? filesIn(STATIC_OVERLAY).map((file): [string, string] => [file, STATIC_OVERLAY])
    : []),
  ...pagesFiles
    .filter((file) => !file.endsWith(APPEND_SUFFIX))
    .map((file): [string, string] => [file, PAGES_OVERLAY]),
]);
const deleted: readonly string[] = isStatic ? STATIC_DELETED_PATHS : [];

/** Where a kept file's text comes from after setup: the overlay's copy, else the Template's. */
function sourceOf(path: string): string | null {
  const folder = overlaid.get(path);
  if (folder !== undefined) return join(folder, path);
  const isDeleted = deleted.some((d) => path === d || path.startsWith(`${d}/`));
  return isDeleted || !existsSync(path) ? null : path;
}

// Read and rename everything before writing anything, so a failure changes no file.
const edits: { path: string; text: string; changes: ReturnType<typeof renameInText>["changes"] }[] =
  [];
for (const path of RENAMED_FILES) {
  const source = sourceOf(path);
  if (source === null) continue;
  const result = renameInText(readFileSync(source, "utf8"), choices.name);
  if (result.changes.length > 0) edits.push({ path, ...result });
}
const total = edits.reduce((sum, edit) => sum + edit.changes.length, 0);
if (total === 0) {
  die(`Nothing to rename: "${TEMPLATE_NAME}" is not in ${RENAMED_FILES.join(", ")}.`);
}
const renamedPackage = edits.find((edit) => edit.path === "package.json")?.text;
const packageEdit = existsSync("package.json")
  ? editPackageJson(renamedPackage ?? readFileSync("package.json", "utf8"), choices.profile)
  : null;
if (packageEdit?.ok === false) die(packageEdit.error);

console.log(`Profile: ${choices.profile}${choices.hosting ? `, hosting ${choices.hosting}` : ""}`);
for (const path of deleted) {
  if (!existsSync(path)) continue;
  rmSync(path, { recursive: true });
  console.log(`deleted ${path}`);
}
for (const [path, folder] of overlaid) {
  console.log(`${existsSync(path) ? "replaced" : "added"} ${path}`);
  mkdirSync(dirname(path), { recursive: true });
  cpSync(join(folder, path), path);
}
if (existsSync(SETUP_FOLDER)) {
  rmSync(SETUP_FOLDER, { recursive: true });
  console.log(`deleted ${SETUP_FOLDER}`);
}
for (const { path, text, changes } of edits) {
  writeFileSync(path, text);
  for (const change of changes) {
    console.log(`${path}:${change.line}\n  - ${change.before.trim()}\n  + ${change.after.trim()}`);
  }
}
for (const { path, text } of appended) {
  appendFileSync(path, text);
  console.log(`appended to ${path}`);
}
if (packageEdit?.ok) {
  writeFileSync("package.json", packageEdit.text);
  for (const removal of packageEdit.removed) console.log(`package.json: removed ${removal}`);
  for (const script of packageEdit.added) console.log(`package.json: added scripts ${script}`);
}
mkdirSync(dirname(SETUP_RECORD_PATH), { recursive: true });
writeFileSync(SETUP_RECORD_PATH, `${JSON.stringify(choices, null, 2)}\n`);
console.log(`\nRenamed ${total} line(s) to "${choices.name}" and wrote ${SETUP_RECORD_PATH}.`);
if (!isStatic) {
  console.log("Review with git diff, then commit.");
  process.exit(0);
}

/** Runs a pnpm command in the foreground and returns whether it passed. */
function pnpm(...args: string[]): boolean {
  console.log(`\n$ pnpm ${args.join(" ")}`);
  return spawnSync("pnpm", args, { stdio: "inherit" }).status === 0;
}
// The files and the setup record are written by now, so a plain re-run reports "Already set up".
const RESTORE =
  "Setup has already changed files. To start over, restore the tree with\n  git checkout -- . && git clean -fd\nthen run pnpm init:project again.";
// CI makes pnpm freeze the lockfile by default; this install exists to refresh it.
if (!pnpm("install", "--no-frozen-lockfile")) die(`\npnpm install failed.\n${RESTORE}`);
if (!pnpm("check")) {
  die(`\nThe Static App is set up, but pnpm check failed. Fix it before committing.\n${RESTORE}`);
}
console.log("\nThe Static App is set up and pnpm check passed. Review with git diff, then commit.");
