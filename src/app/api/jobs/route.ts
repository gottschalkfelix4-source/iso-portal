import { NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { listJobs } from "@/lib/db";

export async function GET() {
  if (!(await isAuthorized())) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }
  return NextResponse.json(listJobs(25));
}
