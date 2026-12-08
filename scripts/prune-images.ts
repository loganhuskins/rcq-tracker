// Run by .github/workflows/release.yml after a publish. Deletes all but the newest 3 Release
// images and the newest 3 sha-only images from GHCR; see docs/development/releasing.md.
// Needs `gh`, GH_TOKEN with packages: write, and GITHUB_REPOSITORY.
import { execFileSync } from "node:child_process";
import { z } from "zod";
import { selectImagesToDelete } from "../src/lib/image-retention.ts";

const KEEP = 3;

const env = z.object({ GITHUB_REPOSITORY: z.string().regex(/^[^/]+\/[^/]+$/) }).parse(process.env);

const OwnerSchema = z.object({ type: z.enum(["User", "Organization"]) });
const PagesSchema = z.array(
  z.array(
    z.object({
      id: z.number(),
      created_at: z.string(),
      metadata: z.object({ container: z.object({ tags: z.array(z.string()) }) }),
    }),
  ),
);

const gh = (...args: string[]) => execFileSync("gh", ["api", ...args], { encoding: "utf8" });

const [owner = "", repo = ""] = env.GITHUB_REPOSITORY.split("/");
// GHCR names the package after the image, which is the repository lowercased.
const packageName = repo.toLowerCase();
const { type } = OwnerSchema.parse(JSON.parse(gh(`users/${owner}`)));
const base = `${type === "Organization" ? "orgs" : "users"}/${owner}/packages/container/${packageName}/versions`;

const images = PagesSchema.parse(JSON.parse(gh("--paginate", "--slurp", `${base}?per_page=100`)))
  .flat()
  .map((version) => ({
    id: version.id,
    createdAt: version.created_at,
    tags: version.metadata.container.tags,
  }));

const doomed = selectImagesToDelete(images, KEEP);
for (const id of doomed) {
  const tags = images.find((image) => image.id === id)?.tags.join(", ") ?? "";
  console.log(`Deleting image ${id} (${tags})`);
  gh("--method", "DELETE", `${base}/${id}`);
}
console.log(`Kept ${images.length - doomed.length} of ${images.length} image(s).`);
