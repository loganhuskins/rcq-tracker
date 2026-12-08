import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createStaticServer } from "./static-server.ts";

const outer = mkdtempSync(join(tmpdir(), "static-server-"));
const root = join(outer, "out");
mkdirSync(join(root, "about"), { recursive: true });
mkdirSync(join(root, "_next"));
writeFileSync(join(root, "index.html"), "<h1>Home</h1>");
writeFileSync(join(root, "about/index.html"), "<h1>About</h1>");
writeFileSync(join(root, "team.html"), "<h1>Team</h1>");
writeFileSync(join(root, "404.html"), "<h1>Missing</h1>");
writeFileSync(join(root, "_next/app.js"), "console.log(1)");
writeFileSync(join(root, "_next/app.css"), "body{}");
// A file beside the export folder, which a path traversal would reach.
writeFileSync(join(outer, "secret.txt"), "secret");

/** Starts a server for the export on a free local port; returns its URL and how to stop it. */
async function listen(basePath?: string): Promise<{ url: string; close: () => void }> {
  const server = createStaticServer(root, basePath);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("server has no port");
  return { url: `http://127.0.0.1:${address.port}`, close: () => server.close() };
}

let base = "";
beforeAll(async () => {
  const started = await listen();
  base = started.url;
  return started.close;
});
afterAll(() => {
  rmSync(outer, { recursive: true, force: true });
});

describe("createStaticServer", () => {
  it.each([
    ["/", "<h1>Home</h1>", "text/html"],
    ["/about/", "<h1>About</h1>", "text/html"],
    ["/about", "<h1>About</h1>", "text/html"],
    ["/team", "<h1>Team</h1>", "text/html"],
    ["/_next/app.js", "console.log(1)", "text/javascript"],
    ["/_next/app.css", "body{}", "text/css"],
  ])("serves %s with the right type", async (path, body, type) => {
    const response = await fetch(base + path);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain(type);
    expect(await response.text()).toBe(body);
  });

  it("answers an unknown path with 404.html and status 404", async () => {
    const response = await fetch(`${base}/nope`);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("<h1>Missing</h1>");
  });

  it("does not serve files outside the export folder", async () => {
    const response = await fetch(`${base}/%2e%2e/secret.txt`);
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain("secret");
  });

  it("answers a non-GET request with 405", async () => {
    expect((await fetch(base, { method: "POST" })).status).toBe(405);
  });
});

describe("createStaticServer under a base path", () => {
  let basedUrl = "";
  beforeAll(async () => {
    const started = await listen("/my-app");
    basedUrl = started.url;
    return started.close;
  });

  it.each([
    ["/my-app/", "<h1>Home</h1>"],
    ["/my-app", "<h1>Home</h1>"],
    ["/my-app/about/", "<h1>About</h1>"],
    ["/my-app/_next/app.js", "console.log(1)"],
  ])("serves %s from the export", async (path, body) => {
    const response = await fetch(basedUrl + path);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(body);
  });

  it.each(["/", "/about/", "/_next/app.js", "/my-appendix/"])(
    "answers %s, outside the base path, with the 404 page",
    async (path) => {
      const response = await fetch(basedUrl + path);
      expect(response.status).toBe(404);
      expect(await response.text()).toBe("<h1>Missing</h1>");
    },
  );
});
