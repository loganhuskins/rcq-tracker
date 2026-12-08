/** The name the Template ships under. `pnpm init:project` replaces it; CI fails if it is left behind. */
// ast-grep-ignore: glossary-avoided-terms
export const TEMPLATE_NAME = "typescript-app-template";

/** The committed record of the choices setup made, relative to the repository root. */
export const SETUP_RECORD_PATH = "config/setup.json";

/**
 * The Template-only folder: the overlays and the setup test suite. Every setup deletes it, a
 * Static setup once the overlays are copied.
 */
export const SETUP_FOLDER = "src/setup";

/** Files whose Static version differs, copied over the Template by a Static setup. */
export const STATIC_OVERLAY = "src/setup/static";

/**
 * Files a GitHub Pages setup adds on top of the Static overlay. A file named `<path>.append` is
 * added to the end of `<path>`; any other file is copied as it is.
 */
export const PAGES_OVERLAY = "src/setup/github-pages";

/** The suffix that marks a Pages overlay file as text to add to the end of an existing file. */
export const APPEND_SUFFIX = ".append";

/** Server-only paths a Static setup deletes, relative to the repository root. */
export const STATIC_DELETED_PATHS = [
  // The Example feature and the database.
  "src/features",
  "src/lib/schema.ts",
  "src/lib/db.ts",
  "src/lib/db.integration.test.ts",
  "src/lib/error-message.ts",
  "src/lib/error-message.test.ts",
  "src/components/ui/input.tsx",
  "src/app/loading.tsx",
  "drizzle",
  "config/drizzle.config.ts",
  "scripts/migrate.ts",
  // The health check and startup validation.
  "src/app/api",
  "src/instrumentation.ts",
  "scripts/health.ts",
  // The database-backed e2e specs.
  "e2e/health.spec.ts",
  "e2e/tasks.spec.ts",
  // Docker and Releases.
  "deploy",
  "scripts/check-container.sh",
  ".github/workflows/release.yml",
  "scripts/release-plan.ts",
  "scripts/prune-images.ts",
  "src/lib/release-version.ts",
  "src/lib/release-version.test.ts",
  "src/lib/image-retention.ts",
  "src/lib/image-retention.test.ts",
  // The docs for them.
  "docs/development/docker.md",
  "docs/development/releasing.md",
  "docs/development/removing-the-example-feature.md",
] as const;

/** The Template-only script that runs the setup suite; every App drops it with `src/setup/`. */
const SETUP_SCRIPT = "test:setup";

type PackageEdit = {
  /** Scripts to drop; every other script loses its ` && pnpm <name>` calls to them. */
  scripts: readonly string[];
  /** Scripts to add, after `build`. */
  added: Readonly<Record<string, string>>;
  /** Direct dependencies to drop. */
  dependencies: readonly string[];
};

const PACKAGE_EDITS: Record<"static" | "server", PackageEdit> = {
  server: { scripts: [SETUP_SCRIPT], added: {}, dependencies: [] },
  static: {
    scripts: [
      "start",
      "test:integration",
      SETUP_SCRIPT,
      "db:generate",
      "db:migrate",
      "db:studio",
      "check:container",
      "health",
    ],
    // `pnpm preview` serves the export, so it sits next to the script that builds it.
    added: { preview: "node --env-file-if-exists=.env.local scripts/preview.ts" },
    dependencies: ["better-sqlite3", "drizzle-orm", "@types/better-sqlite3", "drizzle-kit"],
  },
};

type StringMap = Record<string, string>;
const isStringMap = (value: unknown): value is StringMap =>
  typeof value === "object" &&
  value !== null &&
  Object.values(value).every((entry) => typeof entry === "string");

/** Deletes the named keys from one package.json field, returning `<field> <key>` for each. */
function removeKeys(pkg: object, field: string, keys: readonly string[]): string[] {
  const map: unknown = Reflect.get(pkg, field);
  if (!isStringMap(map)) return [];
  const present = keys.filter((key) => key in map);
  for (const key of present) Reflect.deleteProperty(map, key);
  return present.map((key) => `${field} ${key}`);
}

type EditedPackage =
  | { ok: true; text: string; removed: string[]; added: string[] }
  | { ok: false; error: string };

/**
 * Removes the Profile's dropped scripts and dependencies from package.json's text, the calls to
 * those scripts from the rest, and adds its new scripts. Every other key, order and pin stays.
 */
export function editPackageJson(text: string, profile: "static" | "server"): EditedPackage {
  const edit = PACKAGE_EDITS[profile];
  let pkg: unknown;
  try {
    pkg = JSON.parse(text);
  } catch {
    return { ok: false, error: "package.json is not valid JSON." };
  }
  if (typeof pkg !== "object" || pkg === null || Array.isArray(pkg)) {
    return { ok: false, error: "package.json is not a JSON object." };
  }
  const removed = [
    ...removeKeys(pkg, "scripts", edit.scripts),
    ...removeKeys(pkg, "dependencies", edit.dependencies),
    ...removeKeys(pkg, "devDependencies", edit.dependencies),
  ];
  const scripts: unknown = Reflect.get(pkg, "scripts");
  if (isStringMap(scripts)) {
    const edited = Object.entries(scripts).flatMap(([key, command]): [string, string][] => {
      const without = edit.scripts.reduce(
        (kept, name) => kept.replaceAll(` && pnpm ${name}`, ""),
        command,
      );
      return key === "build" ? [[key, without], ...Object.entries(edit.added)] : [[key, without]];
    });
    Reflect.set(pkg, "scripts", Object.fromEntries(edited));
  }
  return {
    ok: true,
    text: `${JSON.stringify(pkg, null, 2)}\n`,
    removed,
    added: Object.keys(edit.added),
  };
}

/** Files that carry the Template's name, relative to the repository root. */
export const RENAMED_FILES = [
  "package.json",
  "README.md",
  "AGENTS.md",
  "deploy/compose.yaml",
  "deploy/secrets.op.env",
  "src/app/layout.tsx",
] as const;

// Lowercase words joined by single hyphens: valid as an npm package name, a Docker image
// name, and (once lowercased) a GHCR repository.
const VALID_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_NAME_LENGTH = 100;

type AppName = { ok: true; name: string } | { ok: false; error: string };

export function parseAppName(input: string): AppName {
  if (input.length > 0 && input.length <= MAX_NAME_LENGTH && VALID_NAME.test(input)) {
    return { ok: true, name: input };
  }
  return {
    ok: false,
    error: `Invalid App name "${input}": use lowercase letters, digits and single hyphens (for example my-app), at most ${MAX_NAME_LENGTH} characters.`,
  };
}

type Change = { line: number; before: string; after: string };

/** Replaces the Template name in `text` and reports each changed line. */
export function renameInText(text: string, name: string): { text: string; changes: Change[] } {
  const changes: Change[] = [];
  const lines = text.split("\n").map((before, index) => {
    if (!before.includes(TEMPLATE_NAME)) return before;
    const after = before.replaceAll(TEMPLATE_NAME, name);
    changes.push({ line: index + 1, before, after });
    return after;
  });
  return { text: lines.join("\n"), changes };
}
