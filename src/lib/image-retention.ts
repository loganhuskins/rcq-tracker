// Picks which published images to delete from the registry. A Release image carries a full semver
// tag; a sha-only image carries nothing but `sha-<short>`. Anything else is left alone: an untagged
// image may be part of a kept image, and an unknown tag means someone pinned it on purpose.

/** One version of the image in the registry. */
type PublishedImage = { id: number; createdAt: string; tags: string[] };

type Kind = "release" | "sha" | "other";

const RELEASE_TAG = /^\d+\.\d+\.\d+$/;

function kindOf(image: PublishedImage): Kind {
  if (image.tags.some((tag) => RELEASE_TAG.test(tag))) return "release";
  if (image.tags.length > 0 && image.tags.every((tag) => tag.startsWith("sha-"))) return "sha";
  return "other";
}

/** Ids of the images to delete: all but the newest `keep` Release and `keep` sha-only images. */
export function selectImagesToDelete(images: PublishedImage[], keep: number): number[] {
  const newestFirst = images.toSorted((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const doomed: number[] = [];
  for (const kind of ["release", "sha"] as const) {
    const ofKind = newestFirst.filter((image) => kindOf(image) === kind);
    doomed.push(...ofKind.slice(keep).map((image) => image.id));
  }
  return doomed;
}
