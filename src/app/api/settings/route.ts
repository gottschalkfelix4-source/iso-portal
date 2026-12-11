import { NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { setSetting } from "@/lib/db";

export async function POST(request: Request) {
  if (!(await isAuthorized())) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    autoRefresh?: boolean;
    intervalHours?: number;
  };

  if (typeof body.autoRefresh === "boolean") {
    setSetting("auto_refresh", body.autoRefresh ? "1" : "0");
  }
  if (typeof body.intervalHours === "number" && body.intervalHours >= 1 && body.intervalHours <= 168) {
    setSetting("refresh_hours", String(Math.round(body.intervalHours)));
  }

  return NextResponse.json({ ok: true });
}
