// The setup suite: each run exports HEAD into a disposable folder outside the repo, runs setup
// there, installs with a frozen lockfile and runs the generated App's own `pnpm check:full`.
// Slow, so it runs through `pnpm test:setup` and its own CI job, never `check` or `check:full`.
// A later Profile or hosting adds one entry to RUNS.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { TEMPLATE_NAME } from "../lib/init-project.ts";

type Run = {
  label: string;
  name: string;
  setupArgs: string[];
  record: object;
  /** `BASE_PATH` for the App's own check:full, so its build and e2e run under a sub-path. */
  basePath?: string;
  /** Checks on the set-up App before its check:full runs. */
  before?: (app: string) => void;
  /** Extra checks on the set-up App once its check:full has passed. */
  after?: (app: string) => void;
};

// References to infrastructure a Static App removes: the database, the health check, Docker,
// GHCR and Releases. Scanned in code, config, docs, workflows and agent files alike.
const REMOVED_INFRASTRUCTURE =
  /drizzle|sqlite|DATABASE_PATH|databasePath|api\/health|health\.ts|pnpm health|instrumentation|migrat|docker|compose\.yaml|secrets\.op|op:\/\/|check-container|check:container|ghcr|release-plan|prune-images|e2e\.db|features\/tasks|^\/data\/|integration test|test:integration|\.integration\.|releasing|release:(patch|minor|major)|release\.yml|publish job|publish:|removing-the-example/im;
const REMOVED_DEPENDENCY = /drizzle|sqlite/;
// The setup command stays in every App, and it names what a Static setup deletes.
const SETUP_FILES = new Set([
  "scripts/init-project.ts",
  "src/lib/init-project.ts",
  "src/lib/init-project.test.ts",
  "src/lib/setup-choices.ts",
  "src/lib/setup-choices.test.ts",
  // A machine-wide guard against pruning shared Docker state; it names Docker on purpose.
  ".claude/hooks/check-bash.mjs",
  ".claude/hooks/check-bash.test.ts",
]);
// Source, scripts, config and env: every folder and root file a Static App runs or reads.
const SCANNED = [
  "README.md",
  "AGENTS.md",
  ".gitignore",
  ".github",
  ".claude",
  "docs/agents",
  "docs/development",
  "src",
  "scripts",
  "e2e",
  "config",
  "public",
  ".env.example",
  "package.json",
  "pnpm-workspace.yaml",
  "next.config.ts",
  "playwright.config.ts",
  "vitest.config.ts",
  "tsconfig.json",
  ".oxlintrc.json",
  ".oxfmtrc.json",
  ".worktreeinclude",
  "postcss.config.mjs",
  "components.json",
];

const RUNS: Run[] = [
  {
    label: "Server",
    name: "setup-suite-server",
    setupArgs: ["--profile", "server"],
    record: { name: "setup-suite-server", profile: "server", hosting: null },
    before: (app) => {
      // The Template-only setup machinery goes with every setup.
      expect(existsSync(join(app, "src/setup"))).toBe(false);
      expect(JSON.parse(readFileSync(join(app, "package.json"), "utf8"))).not.toHaveProperty(
        "scripts.test:setup",
      );
    },
  },
  {
    label: "Static + generic",
    name: "setup-suite-static",
    setupArgs: ["--profile", "static", "--hosting", "static"],
    record: { name: "setup-suite-static", profile: "static", hosting: "static" },
    before: (app) => {
      // The same choices answered at the prompts, with piped input, give the same App.
      const interactive = exportHead();
      const answers = "setup-suite-static\nstatic\nstatic\n";
      step("node", ["scripts/init-project.ts", "--interactive"], interactive, answers);
      expect(treeOf(interactive)).toEqual(treeOf(app));
    },
    after: (app) => {
      // check:full ends with `pnpm build`, which writes the export.
      expect(existsSync(join(app, "out/index.html"))).toBe(true);
      expect(existsSync(join(app, "out/about/index.html"))).toBe(true);
      expect(existsSync(join(app, "src/setup"))).toBe(false);
      expect(pagesMentions(app)).toEqual([]);
      expect(readFileSync(join(app, "out/index.html"), "utf8")).toContain('"/_next/');
      expect(leftoverInfrastructure(app)).toEqual([]);
      expect(unknownPnpmCommands(app)).toEqual([]);
      const dependencies = directDependencies(app);
      expect(dependencies.filter(([dep]) => REMOVED_DEPENDENCY.test(dep))).toEqual([]);
      expect(dependencies.filter(([, version]) => !/^\d+\.\d+\.\d+$/.test(version))).toEqual([]);

      const setup = ["scripts/init-project.ts", "setup-suite-static", "--profile"];
      const repeat = run("node", [...setup, "static", "--hosting", "static"], app);
      expect(repeat.status).toBe(0);
      expect(repeat.out).toContain("Already set up");
      const server = run("node", [...setup, "server"], app);
      expect(server.status).toBe(1);
      expect(server.err).toContain("profile static");
    },
  },
  pagesRun("setup-suite-pages-root", ""),
  pagesRun("setup-suite-pages-subpath", "/setup-suite-pages-subpath"),
];

/** A Static + Pages run, built at the root or under `basePath` (`/<name>`). */
function pagesRun(name: string, basePath: string): Run {
  return {
    label: `Static + Pages at ${basePath === "" ? "the root" : basePath}`,
    name,
    setupArgs: ["--profile", "static", "--hosting", "github-pages"],
    record: { name, profile: "static", hosting: "github-pages" },
    basePath,
    after: (app) => {
      // check:full ran the e2e suite and the build with BASE_PATH set.
      const home = readFileSync(join(app, "out/index.html"), "utf8");
      expect(existsSync(join(app, "out/_next"))).toBe(true);
      expect(home).toContain(`"${basePath}/_next/`);
      if (basePath !== "") expect(home).not.toContain('"/_next/');

      const workflow = readFileSync(join(app, ".github/workflows/ci.yml"), "utf8");
      const job = workflow.slice(workflow.indexOf("\n  deploy-pages:"));
      expect(job).toContain("needs: [check]");
      expect(job).toContain("github.event_name == 'push' && github.ref == 'refs/heads/main'");
      expect(job).toMatch(/uses: actions\/configure-pages@v\d+/);
      expect(job).toContain("BASE_PATH: ${{ steps.pages.outputs.base_path }}");
      expect(job).toContain("touch out/.nojekyll");
      expect(job).toMatch(/uses: actions\/upload-pages-artifact@v\d+/);
      expect(job).toContain("include-hidden-files: true");
      expect(job).toMatch(/uses: actions\/deploy-pages@v\d+/);
      expect(job).toContain("path: out");
      expect(workflow).not.toContain("\n  publish:");

      // The docs name the owner's manual steps.
      const docs = readFileSync(join(app, "docs/development/github-pages.md"), "utf8");
      expect(docs).toContain("Source to **GitHub Actions**");
      expect(docs).toContain("Custom domain");
      expect(docs).toContain("DNS");
      const readme = readFileSync(join(app, "README.md"), "utf8");
      expect(readme).toContain("docs/development/github-pages.md");

      expect(existsSync(join(app, "src/setup"))).toBe(false);
      expect(leftoverInfrastructure(app)).toEqual([]);
      expect(unknownPnpmCommands(app)).toEqual([]);

      const repeat = run(
        "node",
        ["scripts/init-project.ts", name, "--profile", "static", "--hosting", "github-pages"],
        app,
      );
      expect(repeat.status).toBe(0);
      expect(repeat.out).toContain("Already set up");
    },
  };
}

// Files that keep the Template name on purpose; the CI leftover check excludes the same two.
const KEEPS_OLD_NAME = ["src/lib/init-project.ts", ".github/workflows/ci.yml"];
const SKIPPED_FOLDERS = new Set(["node_modules", ".next", ".next-e2e", "out", "test-results"]);

const repoRoot = process.cwd();
const folders: string[] = [];
afterAll(() => {
  for (const folder of folders) rmSync(folder, { recursive: true, force: true });
});

/** Runs a command outside Vitest's environment and returns its exit status and output. */
function run(
  command: string,
  args: string[],
  cwd: string,
  input?: string,
  variables: string[] = [],
) {
  // The copy runs outside Vitest: drop its variables so the App's own scripts see a normal shell.
  const unset = ["NODE_ENV", "VITEST", "VITEST_POOL_ID", "VITEST_WORKER_ID"].flatMap((key) => [
    "-u",
    key,
  ]);
  const result = spawnSync("env", [...unset, "CI=true", ...variables, command, ...args], {
    cwd,
    input,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  return { status: result.status, signal: result.signal, out: result.stdout, err: result.stderr };
}

/** Runs a command and throws with its full output when it fails, so the suite shows why. */
function step(
  command: string,
  args: string[],
  cwd: string,
  input?: string,
  variables?: string[],
): string {
  const result = run(command, args, cwd, input, variables);
  if (result.status !== 0) {
    throw new Error(
      `\`${command} ${args.join(" ")}\` failed (${result.status ?? result.signal}) in ${cwd}:\n${result.out}${result.err}`,
    );
  }
  return result.out;
}

/** Exports HEAD (committed files only) into a new folder under the system temp folder. */
function exportHead(): string {
  const folder = mkdtempSync(join(tmpdir(), "setup-suite-"));
  folders.push(folder);
  const archive = join(folder, "head.tar");
  step("git", ["archive", "--format=tar", "--output", archive, "HEAD"], repoRoot);
  const app = join(folder, "app");
  step("mkdir", [app], folder);
  step("tar", ["-xf", archive, "-C", app], folder);
  return app;
}

/** Files at or under `path` (relative to `root`) whose text matches `pattern`. */
function filesMatching(root: string, path: string, pattern: RegExp): string[] {
  const full = join(root, path);
  if (!existsSync(full)) return [];
  if (!statSync(full).isDirectory()) return pattern.test(readFileSync(full, "utf8")) ? [path] : [];
  return readdirSync(full, { withFileTypes: true })
    .filter((entry) => !(entry.isDirectory() && SKIPPED_FOLDERS.has(entry.name)))
    .flatMap((entry) => filesMatching(root, join(path, entry.name), pattern));
}

/** Every file under `root` mapped to its text, so two Apps compare equal only when identical. */
function treeOf(root: string): Record<string, string> {
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)))
    .filter((file) => !file.split("/").some((part) => SKIPPED_FOLDERS.has(part)));
  return Object.fromEntries(
    files.toSorted().map((file) => [file, readFileSync(join(root, file), "utf8")]),
  );
}

function filesWithOldName(root: string): string[] {
  return filesMatching(root, ".", new RegExp(TEMPLATE_NAME))
    .map((file) => relative(".", file))
    .filter((file) => !KEEPS_OLD_NAME.includes(file));
}

/** Files of a generic App that mention GitHub Pages: its job, its docs or its `.nojekyll` file. */
function pagesMentions(app: string): string[] {
  const pages = /github pages|deploy-pages|configure-pages|nojekyll/i;
  return [...DOCUMENTED, ".github"].flatMap((path) => filesMatching(app, path, pages));
}

/** Each scanned line, outside the setup command, that names removed infrastructure. */
function leftoverInfrastructure(app: string): string[] {
  return SCANNED.flatMap((path) => filesMatching(app, path, REMOVED_INFRASTRUCTURE))
    .filter((file) => !SETUP_FILES.has(file))
    .flatMap((file) =>
      readFileSync(join(app, file), "utf8")
        .split("\n")
        .flatMap((text, index) =>
          REMOVED_INFRASTRUCTURE.test(text) ? [`${file}:${index + 1}: ${text.trim()}`] : [],
        ),
    );
}

// pnpm's own commands, which need no package.json script.
const PNPM_COMMANDS = new Set(["install", "exec", "dlx", "add", "remove", "update", "run"]);
const DOCUMENTED = ["README.md", "AGENTS.md", "docs/agents", "docs/development"];

/** Each `pnpm <name>` in the docs that is neither a package.json script nor a pnpm command. */
function unknownPnpmCommands(app: string): string[] {
  const { scripts } = z
    .object({ scripts: z.record(z.string(), z.string()) })
    .parse(JSON.parse(readFileSync(join(app, "package.json"), "utf8")));
  return DOCUMENTED.flatMap((path) => filesMatching(app, path, /pnpm [a-z]/)).flatMap((file) =>
    [...readFileSync(join(app, file), "utf8").matchAll(/(?:`|^)pnpm ([a-z][\w:-]*)/gm)]
      .map((match) => match[1] ?? "")
      .filter((name) => !(name in scripts) && !PNPM_COMMANDS.has(name))
      .map((name) => `${file}: pnpm ${name}`),
  );
}

const packageJson = z.object({
  dependencies: z.record(z.string(), z.string()),
  devDependencies: z.record(z.string(), z.string()),
});

/** Every direct dependency with its version range, from dependencies and devDependencies. */
function directDependencies(app: string): [string, string][] {
  const pkg = packageJson.parse(JSON.parse(readFileSync(join(app, "package.json"), "utf8")));
  return [...Object.entries(pkg.dependencies), ...Object.entries(pkg.devDependencies)];
}

describe("setup on a fresh copy of HEAD", () => {
  it.each(RUNS)("$label: sets up an App whose check:full passes", (entry) => {
    const app = exportHead();

    const output = step("node", ["scripts/init-project.ts", entry.name, ...entry.setupArgs], app);
    expect(output).toContain(`Profile: ${entry.setupArgs[1]}`);

    expect(JSON.parse(readFileSync(join(app, "config/setup.json"), "utf8"))).toEqual(entry.record);
    expect(JSON.parse(readFileSync(join(app, "package.json"), "utf8"))).toMatchObject({
      name: entry.name,
    });
    expect(filesWithOldName(app)).toEqual([]);

    step("pnpm", ["install", "--frozen-lockfile"], app);
    entry.before?.(app);
    // The build and the e2e run read BASE_PATH; an empty value is the root.
    step("pnpm", ["check:full"], app, undefined, [`BASE_PATH=${entry.basePath ?? ""}`]);
    entry.after?.(app);
  });
});
