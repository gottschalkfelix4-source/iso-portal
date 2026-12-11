import {
  createJob,
  getJob,
  getSource,
  listSources,
  pruneSource,
  recalcLatest,
  setSourceResult,
  updateJob,
  upsertFile,
  upsertSource,
} from "./db";
import { providers } from "./providers";
import type { JobRow, Provider } from "./types";

const store = globalThis as unknown as {
  __isoRefreshRunning?: Promise<JobRow>;
};

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === "AbortError") return "Zeitüberschreitung";
    return error.message;
  }
  return String(error);
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label}: Zeitüberschreitung`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function isRefreshing(): boolean {
  return Boolean(store.__isoRefreshRunning);
}

export function registerSources(): void {
  for (const provider of providers) {
    upsertSource({
      id: provider.id,
      name: provider.name,
      category: provider.category,
      homepage: provider.homepage,
    });
  }
}

async function run(job: JobRow, only?: string[]): Promise<JobRow> {
  registerSources();

  const targets: Provider[] = providers.filter((p) => !only || only.includes(p.id));
  const enabled = new Map(listSources().map((source) => [source.id, source.enabled !== 0]));
  const failures: string[] = [];
  let processed = 0;
  let totalFiles = 0;

  for (const provider of targets) {
    if (enabled.get(provider.id) === false) {
      processed++;
      continue;
    }

    updateJob(job.id, {
      label: `Prüfe ${provider.name}`,
      progress: targets.length ? processed / targets.length : 0,
      message: `Prüfe ${provider.name} …`,
    });

    try {
      const files = await withTimeout(provider.list(), 180000, provider.name);
      const ids: string[] = [];
      for (const file of files) {
        const row = upsertFile(file);
        ids.push(row.id);
      }
      if (provider.prune !== false && ids.length > 0) pruneSource(provider.id, ids);
      recalcLatest(provider.id);
      setSourceResult(provider.id, "ok", null, files.length);
      totalFiles += files.length;
    } catch (error) {
      const message = errorMessage(error);
      failures.push(`${provider.name}: ${message}`);
      setSourceResult(provider.id, "error", message, 0);
    }

    processed++;
    updateJob(job.id, {
      progress: targets.length ? processed / targets.length : 0,
    });
  }

  updateJob(job.id, {
    label: job.label,
    status: "done",
    progress: 1,
    message:
      failures.length === 0
        ? `${totalFiles} Dateien aus ${processed} Quellen – alle Quellen erreichbar.`
        : `${totalFiles} Dateien aktualisiert. Fehler: ${failures.join(" · ")}`,
  });
  return getJob(job.id) ?? job;
}

/** Starts a refresh in the background (one at a time) and returns its job row. */
export function startRefresh(only?: string[]): JobRow {
  const label = only?.length ? `Aktualisiere ${only.join(", ")}` : "Alle Quellen aktualisieren";
  const job = createJob("refresh", label);

  if (store.__isoRefreshRunning) {
    updateJob(job.id, {
      status: "error",
      message: "Es läuft bereits eine Aktualisierung.",
      progress: 1,
    });
    return getJob(job.id)!;
  }

  store.__isoRefreshRunning = run(job, only).finally(() => {
    store.__isoRefreshRunning = undefined;
  });
  store.__isoRefreshRunning.catch(() => undefined);

  return job;
}

/** Used by the scheduler: waits for completion instead of returning immediately. */
export async function refreshNow(only?: string[]): Promise<JobRow> {
  if (store.__isoRefreshRunning) return store.__isoRefreshRunning;

  registerSources();
  const job = createJob("refresh", "Automatische Aktualisierung");
  const promise = run(job, only).finally(() => {
    store.__isoRefreshRunning = undefined;
  });
  store.__isoRefreshRunning = promise;
  return promise;
}

export function sourceSummary(): { id: string; name: string; enabled: boolean; lastRun: string | null; status: string | null; error: string | null; count: number }[] {
  return listSources().map((source) => ({
    id: source.id,
    name: source.name,
    enabled: source.enabled !== 0,
    lastRun: source.last_run,
    status: source.last_status,
    error: source.last_error,
    count: source.file_count,
  }));
}

export function sourceEnabled(id: string): boolean {
  return getSource(id)?.enabled !== 0;
}
