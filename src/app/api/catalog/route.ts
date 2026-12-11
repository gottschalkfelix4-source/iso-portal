import { NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { groupProducts, listFiles, stats } from "@/lib/db";
import type { Category } from "@/lib/types";

export async function GET(request: Request) {
  if (!(await isAuthorized())) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }

  const url = new URL(request.url);
  const category = (url.searchParams.get("category") ?? "all") as Category | "all";
  const query = url.searchParams.get("q") ?? undefined;

  const groups = groupProducts(listFiles({ category, query }));
  return NextResponse.json({
    stats: stats(),
    products: groups.map((group) => ({
      source: group.sourceId,
      product: group.product,
      category: group.category,
      latest: group.latestRelease,
      editions: group.editions,
      arches: group.arches,
      files: group.files.map((file) => ({
        id: file.id,
        release: file.release,
        edition: file.edition,
        arch: file.arch,
        size: file.size,
        sha256: file.sha256,
        sha1: file.sha1,
        filename: file.file_name,
        url: `/api/download/${file.id}`,
        officialUrl: file.url,
        downloadedAt: file.released_at,
        cached: file.cache_state === "ready",
      })),
    })),
  });
}
