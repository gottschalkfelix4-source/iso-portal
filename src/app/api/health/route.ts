import { NextResponse } from "next/server";
import { stats } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const numbers = stats();
  return NextResponse.json({
    ok: true,
    files: numbers.files,
    sources: numbers.sources,
    lastRefresh: numbers.lastRefresh,
  });
}
