import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // The e2e server builds into its own folder so it can run beside `pnpm dev`.
  distDir: process.env["NEXT_DIST_DIR"] ?? ".next",
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
