import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sampleSchedule } from "../src/features/schedule/sample-rcqs.fixture";
import { fixtureLeaks, sampleVenues } from "./check-export.ts";

function exportWith(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "export-"));
  for (const [path, text] of Object.entries(files)) {
    const file = join(root, path);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, text);
  }
  return root;
}

describe("fixtureLeaks", () => {
  it("knows every sample RCQ's venue", () => {
    expect(new Set(sampleVenues)).toEqual(new Set(sampleSchedule.rcqs.map((rcq) => rcq.venue)));
  });

  it("passes an export with only the real page", () => {
    const root = exportWith({ "index.html": "<h1>Oklahoma RCQ Circuit</h1>", "404.html": "" });
    expect(fixtureLeaks(root)).toEqual([]);
  });

  it("reports the fixture route", () => {
    const root = exportWith({ "index.html": "", "fixture/empty/index.html": "" });
    expect(fixtureLeaks(root)).toEqual(["fixture: the test-only fixture route"]);
  });

  it("reports a file that names a sample venue", () => {
    const root = exportWith({ "_next/static/chunk.js": 'venue:"Norman Cards"' });
    expect(fixtureLeaks(root)).toEqual([
      `${join("_next", "static", "chunk.js")}: names the sample venue "Norman Cards"`,
    ]);
  });
});
