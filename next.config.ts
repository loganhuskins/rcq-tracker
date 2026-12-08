import type { NextConfig } from "next";
import { loadConfig } from "./src/lib/env";

const loaded = loadConfig(process.env);
if (!loaded.ok) throw new Error(loaded.error);

const nextConfig: NextConfig = {
  // `next build` prerenders every page into a static export in `out/`; no server runs it.
  output: "export",
  // A route exports as `<route>/index.html`, which every static host serves.
  trailingSlash: true,
  // The default image loader needs a server.
  images: { unoptimized: true },
  // Empty serves from the root. `BASE_PATH=/name` builds for a sub-path. It is inlined at build
  // time, so a different path needs a new build.
  basePath: loaded.config.basePath,
};

export default nextConfig;
