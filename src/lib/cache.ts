import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { once } from "node:events";
import {
  cacheDir,
  createJob,
  getFile,
  getJob,
  setCacheState,
  updateJob,
} from "./db";
import type { FileRow, JobRow } from "./types";

const store = globalThis as unknown as {
  __isoCacheRunning?: Map<string, Promise<void>>;
};

function runningCases(): Map<string, Promise<void>> {
  if (!store.__isoCacheRunning) store.__isoCacheRunning = new Map();
  return store.__isoCacheRunning;
}

export function cachePathFor(file: FileRow): string {
  const safeName = file.file_name.replace(/[^\w.+-]/g, "_");
  return path.join(cacheDir(), file.source_id, safeName);
}

export function isCaching(fileId: string): boolean {
  return runningCases().has(fileId);
}

async function download(job: JobRow, file: FileRow): Promise<void> {
  const target = cachePathFor(file);
  const part = `${target}.part`;
  fs.mkdirSync(path.dirname(target), { recursive: true });

  setCacheState(file.id, "downloading", {
    cache_path: target,
    cache_bytes: 0,
    cache_total: file.size ?? null,
    cache_error: null,
  });

  const controller = new AbortController();
  const res = await fetch(file.url, {
    redirect: "follow",
    signal: controller.signal,
    headers: {
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    },
  });

  if (!res.ok || !res.body) throw new Error(`Download fehlgeschlagen: HTTP ${res.status}`);

  const totalHeader = Number(res.headers.get("content-length"));
  const total = Number.isFinite(totalHeader) && totalHeader > 0 ? totalHeader : file.size ?? null;
  updateJob(job.id, { total });

  const hash256 = createHash("sha256");
  const hash1 = !file.sha256 && file.sha1 ? createHash("sha1") : null;
  const stream = fs.createWriteStream(part);
  const reader = res.body.getReader();
  let bytes = 0;
  let lastReport = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      const chunk = Buffer.from(value);
      bytes += chunk.byteLength;
      hash256.update(chunk);
      hash1?.update(chunk);
      if (!stream.write(chunk)) await once(stream, "drain");

      if (Date.now() - lastReport > 700) {
        lastReport = Date.now();
        const progress = total ? Math.min(bytes / total, 1) : 0;
        updateJob(job.id, { bytes, progress });
        setCacheState(file.id, "downloading", { cache_bytes: bytes, cache_total: total });
      }
    }
    await new Promise<void>((resolve, reject) => {
      stream.end((error?: Error | null) => (error ? reject(error) : resolve()));
    });
  } catch (error) {
    stream.destroy();
    await fs.promises.rm(part, { force: true });
    throw error;
  }

  const digest256 = hash256.digest("hex");
  const digest1 = hash1?.digest("hex") ?? null;

  if (file.sha256 && file.sha256.toLowerCase() !== digest256) {
    await fs.promises.rm(part, { force: true });
    throw new Error(
      `Prüfsumme stimmt nicht: erwartet ${file.sha256.slice(0, 16)}…, erhalten ${digest256.slice(0, 16)}…`,
    );
  }

  if (!file.sha256 && file.sha1 && digest1 && file.sha1.toLowerCase() !== digest1) {
    await fs.promises.rm(part, { force: true });
    throw new Error(
      `SHA-1 stimmt nicht: erwartet ${file.sha1.slice(0, 12)}…, erhalten ${digest1.slice(0, 12)}…`,
    );
  }

  await fs.promises.rename(part, target);
  setCacheState(file.id, "ready", {
    cache_path: target,
    cache_bytes: bytes,
    cache_total: total,
    cache_error: null,
  });
  // Bewusst kein job.status hier: beim Sammel-Cache laufen noch
  // weitere Dateien, den Endstatus setzt der Aufrufer.
  updateJob(job.id, {
    bytes,
    total,
    message: file.sha256
      ? "SHA-256 verifiziert."
      : file.sha1
        ? "SHA-1 verifiziert."
        : "Gespeichert (keine Prüfsumme veröffentlicht).",
  });
}

export function startCache(fileId: string): JobRow {
  const file = getFile(fileId);
  if (!file) throw new Error("Datei unbekannt");
  if (isCaching(fileId)) throw new Error("Wird bereits heruntergeladen");
  if (file.cache_state === "ready") throw new Error("Bereits im Cache");

  const job = createJob("cache", `Cache: ${file.product} ${file.release}`, fileId);

  const promise = (async () => {
    setCacheState(file.id, "queued");
    try {
      await download(job, file);
      updateJob(job.id, { status: "done", progress: 1 });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setCacheState(file.id, "error", { cache_error: message });
      updateJob(job.id, { status: "error", message });
    } finally {
      runningCases().delete(fileId);
    }
  })();

  runningCases().set(fileId, promise);
  promise.catch(() => undefined);
  return job;
}

/**
 * Cacht mehrere Dateien nacheinander (ISOs sind gigagroß, parallele
 * Downloads würden Bandbreite und Platte überfordern). Ein einziger Job
 * dokumentiert den gesamten Lauf.
 */
export function startCacheMany(files: FileRow[], label: string): { job: JobRow; count: number } {
  const targets = files.filter((file) => file.cache_state !== "ready" && !isCaching(file.id));
  if (targets.length === 0) {
    throw new Error("Nichts zu tun – alle Dateien sind bereits im Cache");
  }

  const job = createJob("cache", label, null);
  const totalBytes = targets.reduce((sum, file) => sum + (file.size ?? 0), 0);
  updateJob(job.id, {
    total: totalBytes > 0 ? totalBytes : null,
    message: `${targets.length} Datei(en) eingereiht`,
  });

  const promise = (async () => {
    let done = 0;
    let failed = 0;
    for (const file of targets) {
      const inner = (async () => {
        setCacheState(file.id, "queued");
        try {
          await download(job, file);
          done += 1;
        } catch (error) {
          failed += 1;
          const message = error instanceof Error ? error.message : String(error);
          setCacheState(file.id, "error", { cache_error: message });
        }
      })();
      // Während des Downloads gilt die Datei als "läuft", damit
      // Einzelbuttons und startCache() sie nicht doppelt starten.
      runningCases().set(file.id, inner);
      await inner;
      runningCases().delete(file.id);
      updateJob(job.id, {
        message: `${done + failed} von ${targets.length} verarbeitet · ${failed} Fehler`,
      });
    }
    updateJob(
      job.id,
      failed > 0
        ? { status: "error", message: `${done} Dateien OK, ${failed} mit Fehler` }
        : { status: "done", progress: 1, message: `${done} Datei(en) gecacht` },
    );
  })();

  promise.catch(() => undefined);
  return { job, count: targets.length };
}

export function deleteCache(fileId: string): void {
  const file = getFile(fileId);
  if (!file) throw new Error("Datei unbekannt");
  if (isCaching(fileId)) throw new Error("Wird gerade heruntergeladen");
  const target = file.cache_path || cachePathFor(file);
  fs.rmSync(target, { force: true });
  fs.rmSync(`${target}.part`, { force: true });
  setCacheState(file.id, "none", { cache_path: null, cache_bytes: 0, cache_total: null, cache_error: null });
}
