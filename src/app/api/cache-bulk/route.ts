import { NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { listFiles } from "@/lib/db";
import { startCacheMany } from "@/lib/cache";

/**
 * Sammel-Cache: ohne Body werden alle Dateien eingereiht, mit
 * sourceId + product nur die Dateien eines Systems.
 */
export async function POST(request: Request) {
  if (!(await isAuthorized())) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    sourceId?: string;
    product?: string;
  };

  const files = listFiles({});
  const targets = body.product
    ? files.filter((file) => file.source_id === body.sourceId && file.product === body.product)
    : files;

  if (targets.length === 0) {
    return NextResponse.json({ error: "Keine Dateien für diesen Bereich gefunden" }, { status: 404 });
  }

  try {
    const label = body.product
      ? `Cache gesamt: ${body.product}`
      : "Cache gesamt: alle Dateien";
    const { job, count } = startCacheMany(targets, label);
    return NextResponse.json({ jobId: job.id, count });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 400 },
    );
  }
}