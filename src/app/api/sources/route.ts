import { NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { setSourceEnabled } from "@/lib/db";
import { getProvider } from "@/lib/providers";

export async function POST(request: Request) {
  if (!(await isAuthorized())) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { id?: string; enabled?: boolean };
  if (!body.id || typeof body.enabled !== "boolean" || !getProvider(body.id)) {
    return NextResponse.json({ error: "Ungültige Quelle" }, { status: 400 });
  }

  setSourceEnabled(body.id, body.enabled);
  return NextResponse.json({ ok: true });
}
