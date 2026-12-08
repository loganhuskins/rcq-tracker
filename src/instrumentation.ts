// Runs once when the server starts: refuse to start on missing or invalid environment variables.
export async function register(): Promise<void> {
  if (process.env["NEXT_RUNTIME"] === "nodejs") {
    const { getConfig } = await import("./lib/env.ts");
    getConfig();
  }
}
