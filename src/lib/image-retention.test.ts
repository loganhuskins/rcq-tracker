import { describe, expect, it } from "vitest";
import { selectImagesToDelete } from "./image-retention";

// Ids rise with age: id 1 is the newest image.
const image = (id: number, ...tags: string[]) => ({
  id,
  createdAt: new Date(Date.UTC(2026, 0, 100 - id)).toISOString(),
  tags,
});

describe("selectImagesToDelete", () => {
  it("keeps the newest 3 Release images and the newest 3 sha-only images", () => {
    const images = [
      image(1, "sha-a1"),
      image(2, "1.3.0", "1.3", "1", "sha-a2"),
      image(3, "sha-a3"),
      image(4, "sha-a4"),
      image(5, "1.2.0", "1.2", "sha-a5"),
      image(6, "sha-a6"),
      image(7, "1.1.0", "sha-a7"),
      image(8, "1.0.0", "sha-a8"),
      image(9, "sha-a9"),
    ];
    expect(selectImagesToDelete(images, 3).toSorted((a, b) => a - b)).toEqual([6, 8, 9]);
  });

  it("decides by age, not by the order the registry lists images in", () => {
    const images = [image(4, "sha-d"), image(1, "sha-a"), image(3, "sha-c"), image(2, "sha-b")];
    expect(selectImagesToDelete(images, 3)).toEqual([4]);
  });

  it("never deletes an untagged image, which may belong to a kept image", () => {
    const images = [image(1), image(2), image(3), image(4), image(5)];
    expect(selectImagesToDelete(images, 3)).toEqual([]);
  });

  it("never deletes an image with a tag it does not recognise", () => {
    const images = [image(1, "sha-a"), image(2, "sha-b"), image(3, "sha-c"), image(4, "pinned")];
    expect(selectImagesToDelete(images, 3)).toEqual([]);
  });

  it("deletes nothing when there are no more than 3 of each kind", () => {
    const images = [image(1, "sha-a"), image(2, "1.0.0", "sha-b")];
    expect(selectImagesToDelete(images, 3)).toEqual([]);
  });
});
