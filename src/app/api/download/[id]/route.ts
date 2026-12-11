import fs from "node:fs";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { getFile, incrementDownloads } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };

function contentDisposition(name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

export async function GET(request: Request, context: Context) {
  if (!(await isAuthorized())) {
    return new NextResponse("Nicht angemeldet", { status: 401 });
  }

  const { id } = await context.params;
  const file = getFile(id);
  if (!file) return new NextResponse("Unbekannte Datei", { status: 404 });

  incrementDownloads(id);

  const url = new URL(request.url);
  const forceRedirect = url.searchParams.get("redirect") === "1";
  const isRangeRequest = Boolean(request.headers.get("range"));
  const localPath = file.cache_path;

  const useCache =
    !forceRedirect &&
    file.cache_state === "ready" &&
    Boolean(localPath) &&
    fs.existsSync(localPath as string) &&
    fs.statSync(localPath as string).isFile();

  if (!useCache) {
    // Standard: Weiterleitung zum offiziellen Server des Herstellers.
    return NextResponse.redirect(file.url, 302);
  }

  const path = localPath as string;
  const size = fs.statSync(path).size;
  const headers = new Headers({
    "content-type": "application/octet-stream",
    "content-disposition": contentDisposition(file.file_name),
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=3600",
    "x-iso-source": "cache",
  });

  const range = request.headers.get("range");
  if (!isRangeRequest || !range) {
    headers.set("content-length", String(size));
    const stream = fs.createReadStream(path);
    return new NextResponse(Readable.toWeb(stream) as unknown as ReadableStream, {
      status: 200,
      headers,
    });
  }

  const match = range.match(/^bytes=(\d*)-(\d*)$/);
  if (!match) {
    return new NextResponse("Ungültiger Range-Header", { status: 416 });
  }

  const startRaw = match[1];
  const endRaw = match[2];
  const start = startRaw ? Number(startRaw) : 0;
  const end = endRaw ? Math.min(Number(endRaw), size - 1) : size - 1;

  if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= size) {
    headers.set("content-range", `bytes */${size}`);
    return new NextResponse("Range nicht erfüllbar", { status: 416, headers });
  }

  headers.set("content-length", String(end - start + 1));
  headers.set("content-range", `bytes ${start}-${end}/${size}`);

  const stream = fs.createReadStream(path, { start, end });
  return new NextResponse(Readable.toWeb(stream) as unknown as ReadableStream, {
    status: 206,
    headers,
  });
}
