import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { editPackageJson, TEMPLATE_NAME } from "./init-project";

// The seam is the CLI: `pnpm init:project <name>` runs this script in the repo root.
// Each test runs it in a scratch directory holding a miniature copy of the Template.
const script = resolve("scripts/init-project.ts");

const files: Record<string, string> = {
  "package.json": `{\n  "name": "${TEMPLATE_NAME}"\n}\n`,
  "README.md": `# ${TEMPLATE_NAME}\n\nBody.\n`,
  "AGENTS.md": `# ${TEMPLATE_NAME}\n\nBody.\n`,
  "deploy/compose.yaml": `image: ${TEMPLATE_NAME}:local\nimage: ${TEMPLATE_NAME}:local\n`,
  "deploy/secrets.op.env": `DATABASE_PATH=op://Apps/${TEMPLATE_NAME}/database-path\n`,
  "src/app/layout.tsx": `title: "${TEMPLATE_NAME}",\n`,
};

let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "init-project-"));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function run(...args: string[]) {
  return runWith("", ...args);
}
function runWith(input: string, ...args: string[]) {
  const result = spawnSync("node", [script, ...args], { cwd: dir, encoding: "utf8", input });
  return { status: result.status, out: result.stdout, err: result.stderr };
}
const read = (path: string) => readFileSync(join(dir, path), "utf8");

describe("init:project", () => {
  it("renames every listed file and leaves no trace of the Template name", () => {
    const result = run("my-app");
    expect(result.status).toBe(0);
    expect(read("package.json")).toContain('"name": "my-app"');
    expect(read("README.md")).toBe("# my-app\n\nBody.\n");
    expect(read("AGENTS.md")).toBe("# my-app\n\nBody.\n");
    expect(read("deploy/compose.yaml")).toBe("image: my-app:local\nimage: my-app:local\n");
    expect(read("deploy/secrets.op.env")).toContain("op://Apps/my-app/database-path");
    expect(read("src/app/layout.tsx")).toBe('title: "my-app",\n');
  });

  it("prints each change with its file and line", () => {
    const result = run("my-app");
    expect(result.out).toContain("deploy/compose.yaml:1");
    expect(result.out).toContain("deploy/compose.yaml:2");
    expect(result.out).toContain("package.json:2");
    expect(result.out).toContain("my-app");
  });

  it.each(["", "My App", "My-App", "-app", "app-", "a--b", "a_b", "a/b", "a".repeat(101)])(
    "rejects the invalid name %j and changes nothing",
    (name) => {
      const result = run(name);
      expect(result.status).toBe(1);
      expect(result.err).toMatch(/Invalid App name|Unknown option/);
      expect(read("README.md")).toBe(files["README.md"]);
    },
  );

  it("fails with usage when no name is given", () => {
    const result = run();
    expect(result.status).toBe(1);
    expect(result.err).toContain("Usage: pnpm init:project <name>");
  });

  it("fails when the Template name is missing and no setup was recorded", () => {
    rmSync(join(dir, "README.md"));
    for (const path of [
      "package.json",
      "AGENTS.md",
      "deploy/compose.yaml",
      "deploy/secrets.op.env",
      "src/app/layout.tsx",
    ]) {
      writeFileSync(join(dir, path), "nothing\n");
    }
    const result = run("my-app");
    expect(result.status).toBe(1);
    expect(result.err).toContain("Nothing to rename");
    expect(existsSync(join(dir, record))).toBe(false);
  });

  it("skips listed files that do not exist", () => {
    rmSync(join(dir, "deploy"), { recursive: true });
    const result = run("my-app");
    expect(result.status).toBe(0);
    expect(read("README.md")).toBe("# my-app\n\nBody.\n");
  });
});

const record = "config/setup.json";
const serverRecord = { name: "my-app", profile: "server", hosting: null };

function snapshot() {
  return Object.fromEntries(
    [...Object.keys(files), record].map((p) => [p, existsSync(join(dir, p)) ? read(p) : null]),
  );
}

describe("init:project choices", () => {
  it("records a Server setup with no terminal", () => {
    expect(run("my-app").status).toBe(0);
    expect(JSON.parse(read(record))).toEqual(serverRecord);
  });

  it("deletes the setup folder and the test:setup script in a Server setup", () => {
    mkdirSync(join(dir, "src/setup/static"), { recursive: true });
    writeFileSync(join(dir, "src/setup/static/README.md"), `# ${TEMPLATE_NAME}\n`);
    writeFileSync(
      join(dir, "package.json"),
      `${JSON.stringify({ name: TEMPLATE_NAME, scripts: { "test:setup": "vitest", dev: "next" } }, null, 2)}\n`,
    );
    const result = run("my-app");
    expect(result.status).toBe(0);
    expect(existsSync(join(dir, "src/setup"))).toBe(false);
    expect(JSON.parse(read("package.json"))).toEqual({ name: "my-app", scripts: { dev: "next" } });
    expect(result.out).toContain("deleted src/setup");
    expect(result.out).toContain("package.json: removed scripts test:setup");
  });

  it("produces the same result with --profile server", () => {
    run("my-app");
    const expected = snapshot();
    rmSync(dir, { recursive: true });
    mkdirSync(dir);
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), content);
    }
    expect(run("my-app", "--profile", "server").status).toBe(0);
    expect(snapshot()).toEqual(expected);
  });

  it("produces the same result from piped answers with --interactive", () => {
    run("my-app");
    const expected = snapshot();
    rmSync(dir, { recursive: true });
    mkdirSync(dir);
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), content);
    }
    expect(runWith("my-app\nserver\n", "--interactive").status).toBe(0);
    expect(snapshot()).toEqual(expected);
  });

  it("asks only for the choices not given as flags", () => {
    const result = runWith("server\n", "my-app", "--interactive");
    expect(result.status).toBe(0);
    expect(JSON.parse(read(record))).toEqual(serverRecord);
  });

  it("fails with no terminal when the name is missing, showing an example", () => {
    const result = run("--profile", "server");
    expect(result.status).toBe(1);
    expect(result.err).toContain(
      "pnpm init:project my-app --profile static --hosting github-pages",
    );
    expect(snapshot()).toEqual({ ...files, [record]: null });
  });

  it("fails with no terminal when Static has no hosting, naming the flag", () => {
    const result = run("my-app", "--profile", "static");
    expect(result.status).toBe(1);
    expect(result.err).toContain("--hosting");
    expect(snapshot()).toEqual({ ...files, [record]: null });
  });

  it.each([
    [["my-app", "--profile", "desktop"], "Invalid Profile"],
    [["my-app", "--profile", "static", "--hosting", "ftp"], "Invalid hosting"],
    [["my-app", "--profile", "server", "--hosting", "static"], "--hosting"],
    [["my-app", "--bogus"], "bogus"],
  ])("rejects %j and changes no file", (args, message) => {
    const result = run(...args);
    expect(result.status).toBe(1);
    expect(result.err).toContain(message);
    expect(snapshot()).toEqual({ ...files, [record]: null });
  });

  it("exits 0 and changes no file on a repeat with the same choices", () => {
    run("my-app");
    const after = snapshot();
    const again = run("my-app", "--profile", "server");
    expect(again.status).toBe(0);
    expect(again.out).toContain("Already set up");
    expect(snapshot()).toEqual(after);
  });

  it("fails on a repeat with different choices, naming the current ones", () => {
    run("my-app");
    const after = snapshot();
    const again = run("my-app", "--profile", "static", "--hosting", "static");
    expect(again.status).toBe(1);
    expect(again.err).toContain("my-app");
    expect(again.err).toContain("server");
    expect(snapshot()).toEqual(after);
  });

  it("stops a GitHub Pages setup without the overlay folders and changes no file", () => {
    const result = run("my-app", "--profile", "static", "--hosting", "github-pages");
    expect(result.status).toBe(1);
    expect(result.err).toContain("src/setup/static is missing");
    expect(snapshot()).toEqual({ ...files, [record]: null });
  });

  it("stops a GitHub Pages setup without its own overlay folder and changes no file", () => {
    mkdirSync(join(dir, "src/setup/static"), { recursive: true });
    const result = run("my-app", "--profile", "static", "--hosting", "github-pages");
    expect(result.status).toBe(1);
    expect(result.err).toContain("src/setup/github-pages is missing");
    expect(snapshot()).toEqual({ ...files, [record]: null });
  });

  it("stops a Static setup without the overlay folder and changes no file", () => {
    const result = run("my-app", "--profile", "static", "--hosting", "static");
    expect(result.status).toBe(1);
    expect(result.err).toContain("src/setup/static is missing");
    expect(snapshot()).toEqual({ ...files, [record]: null });
  });

  it("tells the owner how to restore the tree when the install fails after the files are written", () => {
    mkdirSync(join(dir, "src/setup/static"), { recursive: true });
    // A local dependency that does not exist: pnpm install fails without touching the network.
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ name: TEMPLATE_NAME, dependencies: { missing: "file:./missing" } }),
    );
    const result = run("my-app", "--profile", "static", "--hosting", "static");
    expect(result.status).toBe(1);
    expect(result.err).toContain("pnpm install failed");
    expect(result.err).toContain("git checkout -- . && git clean -fd");
  });

  const staticRecord = { name: "my-app", profile: "static", hosting: "static" };

  it("exits 0 and changes no file when a Static App repeats its choices", () => {
    mkdirSync(join(dir, "config"));
    writeFileSync(join(dir, record), JSON.stringify(staticRecord));
    const result = run("my-app", "--profile", "static", "--hosting", "static");
    expect(result.status).toBe(0);
    expect(result.out).toContain("Already set up");
    expect(snapshot()).toEqual({ ...files, [record]: JSON.stringify(staticRecord) });
  });

  it("fails on a Server request in a Static App, naming the current choices", () => {
    mkdirSync(join(dir, "config"));
    writeFileSync(join(dir, record), JSON.stringify(staticRecord));
    const result = run("my-app", "--profile", "server");
    expect(result.status).toBe(1);
    expect(result.err).toContain("profile static, hosting static");
    expect(snapshot()).toEqual({ ...files, [record]: JSON.stringify(staticRecord) });
  });
});

describe("editPackageJson", () => {
  const packageText = JSON.stringify({
    scripts: {
      build: "next build",
      start: "next start",
      "test:setup": "vitest run --project setup",
      test: "pnpm test:unit && pnpm test:integration && pnpm test:e2e",
      "test:integration": "vitest run --project integration",
      "check:full": "pnpm check && pnpm test:integration && pnpm test:e2e && pnpm build",
    },
    dependencies: { "better-sqlite3": "1.0.0", next: "1.0.0" },
  });
  const packageShape = z.object({
    scripts: z.record(z.string(), z.string()),
    dependencies: z.record(z.string(), z.string()),
  });
  function editedFor(profile: "static" | "server") {
    const result = editPackageJson(packageText, profile);
    if (!result.ok) throw new Error(result.error);
    return packageShape.parse(JSON.parse(result.text));
  }
  const edited = editedFor("static");

  it("drops test:integration and the calls to it", () => {
    expect(edited.scripts).not.toHaveProperty("test:integration");
    expect(edited.scripts.test).toBe("pnpm test:unit && pnpm test:e2e");
    expect(edited.scripts["check:full"]).toBe("pnpm check && pnpm test:e2e && pnpm build");
  });

  it("adds a preview script that serves the export, right after build", () => {
    expect(edited.scripts.preview).toBe("node --env-file-if-exists=.env.local scripts/preview.ts");
    const keys = Object.keys(edited.scripts);
    expect(keys.indexOf("preview")).toBe(keys.indexOf("build") + 1);
  });

  it("removes the database dependencies and keeps the rest", () => {
    expect(edited.dependencies).toEqual({ next: "1.0.0" });
  });

  it("drops only test:setup for a Server App", () => {
    const server = editedFor("server");
    expect(server.scripts).not.toHaveProperty("test:setup");
    expect(server.scripts.start).toBe("next start");
    expect(server.scripts).not.toHaveProperty("preview");
    expect(server.dependencies).toEqual({ "better-sqlite3": "1.0.0", next: "1.0.0" });
  });

  it.each(["null", "[1]", "3", "{ not json"])(
    "returns an error for the package.json %j",
    (text) => {
      const result = editPackageJson(text, "static");
      expect(result).toMatchObject({ ok: false });
      if (!result.ok) expect(result.error).toContain("package.json");
    },
  );
});
