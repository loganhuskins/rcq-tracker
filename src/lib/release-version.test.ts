import { describe, expect, it } from "vitest";
import { latestVersionTag, planRelease } from "./release-version";

const pull = (number: number, ...labels: string[]) => ({ number, labels });

describe("planRelease", () => {
  it("plans no Release when no merged PR carries a release label", () => {
    const plan = planRelease({ tags: ["v1.2.3"], pulls: [pull(1), pull(2, "ready-for-agent")] });
    expect(plan).toEqual({ state: "none" });
  });

  it("plans no Release when nothing merged since the latest tag", () => {
    expect(planRelease({ tags: ["v1.2.3"], pulls: [] })).toEqual({ state: "none" });
  });

  it("bumps patch, minor and major from the latest tag", () => {
    const tags = ["v1.2.3"];
    expect(planRelease({ tags, pulls: [pull(1, "release:patch")] })).toEqual({
      state: "release",
      version: "1.2.4",
    });
    expect(planRelease({ tags, pulls: [pull(1, "release:minor")] })).toEqual({
      state: "release",
      version: "1.3.0",
    });
    expect(planRelease({ tags, pulls: [pull(1, "release:major")] })).toEqual({
      state: "release",
      version: "2.0.0",
    });
  });

  it("takes the highest level across the PRs merged since the latest tag", () => {
    const plan = planRelease({
      tags: ["v1.2.3"],
      pulls: [pull(1, "release:patch"), pull(2), pull(3, "release:minor")],
    });
    expect(plan).toEqual({ state: "release", version: "1.3.0" });
  });

  it("bumps from the highest semver tag, ignoring tags that are not versions", () => {
    const plan = planRelease({
      tags: ["v0.9.0", "v0.10.0", "v0.2.5", "nightly", "v1.0", "1.5.0"],
      pulls: [pull(1, "release:patch")],
    });
    expect(plan).toEqual({ state: "release", version: "0.10.1" });
  });

  it("maps a major bump to minor while the version is 0.x", () => {
    const plan = planRelease({ tags: ["v0.1.0"], pulls: [pull(1, "release:major")] });
    expect(plan).toEqual({ state: "release", version: "0.2.0" });
  });

  it("starts from 0.0.0 when there is no version tag", () => {
    expect(planRelease({ tags: [], pulls: [pull(1, "release:patch")] })).toEqual({
      state: "release",
      version: "0.0.1",
    });
    expect(planRelease({ tags: [], pulls: [pull(1, "release:major")] })).toEqual({
      state: "release",
      version: "0.1.0",
    });
  });

  it("fails and names the PR when one PR carries two release labels", () => {
    const plan = planRelease({
      tags: ["v1.2.3"],
      pulls: [pull(7, "release:patch", "release:minor")],
    });
    expect(plan.state).toBe("error");
    if (plan.state !== "error") return;
    expect(plan.error).toContain("#7");
  });

  it("fails on an unknown release label instead of guessing a level", () => {
    const plan = planRelease({ tags: ["v1.2.3"], pulls: [pull(4, "release:huge")] });
    expect(plan.state).toBe("error");
    if (plan.state !== "error") return;
    expect(plan.error).toContain("release:huge");
  });
});

describe("latestVersionTag", () => {
  it("returns the highest vX.Y.Z tag by version, not by text", () => {
    expect(latestVersionTag(["v0.9.0", "v0.10.0", "v1.0", "nightly"])).toBe("v0.10.0");
  });

  it("returns null when no tag is a version", () => {
    expect(latestVersionTag(["nightly"])).toBeNull();
  });
});
