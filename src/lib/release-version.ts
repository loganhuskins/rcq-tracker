// Decides the next Release from the version tags and the release labels on the PRs merged since
// the latest one. docs/development/releasing.md is the rule agents follow when they label.

type Version = { major: number; minor: number; patch: number };

const LEVELS = ["patch", "minor", "major"] as const;
type Level = (typeof LEVELS)[number];

const LABEL_PREFIX = "release:";

/** A merged PR and its label names. */
export type MergedPull = { number: number; labels: string[] };

type ReleasePlan =
  | { state: "none" }
  | { state: "release"; version: string }
  | { state: "error"; error: string };

type LevelResult = { ok: true; level: Level | null } | { ok: false; error: string };

const VERSION_TAG = /^v(\d+)\.(\d+)\.(\d+)$/;

function parseVersionTag(tag: string): Version | null {
  const match = VERSION_TAG.exec(tag);
  if (match === null) return null;
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

function compareVersions(a: Version, b: Version): number {
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch;
}

/** The highest `vX.Y.Z` tag, or null when there is none. Other tags are ignored. */
export function latestVersionTag(tags: string[]): string | null {
  let latest: { tag: string; version: Version } | null = null;
  for (const tag of tags) {
    const version = parseVersionTag(tag);
    if (version === null) continue;
    if (latest !== null && compareVersions(version, latest.version) <= 0) continue;
    latest = { tag, version };
  }
  return latest?.tag ?? null;
}

function isLevel(value: string): value is Level {
  return LEVELS.some((level) => level === value);
}

function levelOfPull(pull: MergedPull): LevelResult {
  const labels = pull.labels.filter((label) => label.startsWith(LABEL_PREFIX));
  if (labels.length > 1) {
    return { ok: false, error: `PR #${pull.number} has more than one label: ${labels.join(", ")}` };
  }
  const label = labels[0];
  if (label === undefined) return { ok: true, level: null };
  const level = label.slice(LABEL_PREFIX.length);
  if (!isLevel(level)) {
    return { ok: false, error: `PR #${pull.number} has an unknown label: ${label}` };
  }
  return { ok: true, level };
}

function bump(version: Version, level: Level): Version {
  // While on 0.x a breaking change bumps minor; 1.0.0 is cut by hand.
  const effective = level === "major" && version.major === 0 ? "minor" : level;
  switch (effective) {
    case "major":
      return { major: version.major + 1, minor: 0, patch: 0 };
    case "minor":
      return { major: version.major, minor: version.minor + 1, patch: 0 };
    case "patch":
      return { ...version, patch: version.patch + 1 };
    default: {
      const unreachable: never = effective;
      return unreachable;
    }
  }
}

export function planRelease(input: { tags: string[]; pulls: MergedPull[] }): ReleasePlan {
  let highest: Level | null = null;
  for (const pull of input.pulls) {
    const result = levelOfPull(pull);
    if (!result.ok) return { state: "error", error: result.error };
    if (result.level === null) continue;
    if (highest === null || LEVELS.indexOf(result.level) > LEVELS.indexOf(highest)) {
      highest = result.level;
    }
  }
  if (highest === null) return { state: "none" };

  const latest = latestVersionTag(input.tags);
  const current = (latest === null ? null : parseVersionTag(latest)) ?? {
    major: 0,
    minor: 0,
    patch: 0,
  };
  const next = bump(current, highest);
  return { state: "release", version: `${next.major}.${next.minor}.${next.patch}` };
}
