import { checkDatabase, connectDatabase } from "@/lib/db";

export const dynamic = "force-dynamic";

export function GET(): Response {
  // A bad configuration or an unopenable database is unhealthy, not a crash.
  const connected = connectDatabase();
  if (!connected.ok) {
    return Response.json({ status: "error", error: connected.error }, { status: 503 });
  }
  const check = checkDatabase(connected.connection);
  if (check.ok) return Response.json({ status: "ok" });
  return Response.json({ status: "error", error: check.error }, { status: 503 });
}
