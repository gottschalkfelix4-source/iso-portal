import { NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { startRefresh } from "@/lib/refresh";

export async function POST(request: Request) {
  if (!(await isAuthorized())) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { sources?: unknown };
  const only = Array.isArray(body.sources)
    ? body.sources.filter((value): value is string => typeof value === "string")
    : undefined;

  const job = startRefresh(only);
  return NextResponse.json({ jobId: job.id, status: job.status });
}
