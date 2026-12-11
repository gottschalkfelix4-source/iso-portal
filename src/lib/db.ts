import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import type {
  Category,
  FileRow,
  IsoFile,
  JobRow,
  JobStatus,
  JobType,
  ProductGroup,
  SourceRow,
} from "./types";
import { compareVersions, fileId, unique } from "./util";

const globalStore = globalThis as unknown as { __isoPortalDb?: DatabaseSync };

export function dataDir(): string {
  return process.env.DATA_DIR || path.join(process.cwd(), "data");
}

export function cacheDir(): string {
  return process.env.CACHE_DIR || path.join(dataDir(), "cache");
}

export function db(): DatabaseSync {
  if (globalStore.__isoPortalDb) return globalStore.__isoPortalDb;

  fs.mkdirSync(dataDir(), { recursive: true });
  const file = path.join(dataDir(), "portal.db");
  const database = new DatabaseSync(file);
  database.exec("PRAGMA journal_mode = WAL;");
  database.exec("PRAGMA foreign_keys = ON;");
  database.exec(`
    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY,
      source_id TEXT NOT NULL,
      source_name TEXT NOT NULL,
      category TEXT NOT NULL,
      product TEXT NOT NULL,
      release TEXT NOT NULL,
      edition TEXT NOT NULL,
      arch TEXT NOT NULL,
      file_name TEXT NOT NULL,
      url TEXT NOT NULL,
      sha256 TEXT,
      sha1 TEXT,
      size INTEGER,
      released_at TEXT,
      homepage TEXT,
      notes TEXT,
      is_latest INTEGER NOT NULL DEFAULT 0,
      discovered_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      downloads INTEGER NOT NULL DEFAULT 0,
      cache_state TEXT NOT NULL DEFAULT 'none',
      cache_path TEXT,
      cache_bytes INTEGER NOT NULL DEFAULT 0,
      cache_total INTEGER,
      cache_error TEXT,
      UNIQUE (source_id, product, release, edition, arch, file_name)
    );

    CREATE TABLE IF NOT EXISTS sources (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      homepage TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      last_run TEXT,
      last_status TEXT,
      last_error TEXT,
      file_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      target TEXT,
      label TEXT NOT NULL,
      status TEXT NOT NULL,
      progress REAL NOT NULL DEFAULT 0,
      bytes INTEGER NOT NULL DEFAULT 0,
      total INTEGER,
      message TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_files_latest ON files (is_latest, category);
    CREATE INDEX IF NOT EXISTS idx_files_product ON files (source_id, product, edition, arch);
    CREATE INDEX IF NOT EXISTS idx_jobs_created ON jobs (created_at DESC);
  `);

  // Migration für bestehende Installationen ohne sha1-Spalte.
  try {
    database.exec("ALTER TABLE files ADD COLUMN sha1 TEXT");
  } catch {
    // Spalte existiert bereits.
  }

  globalStore.__isoPortalDb = database;
  return database;
}

/* ------------------------------------------------------------------ settings */

export function getSetting(key: string): string | null {
  const row = db().prepare("SELECT value FROM settings WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

export function setSetting(key: string, value: string): void {
  db()
    .prepare(
      "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    )
    .run(key, value);
}

/* ------------------------------------------------------------------- sources */

export function listSources(): SourceRow[] {
  return db()
    .prepare(
      `SELECT * FROM sources
       ORDER BY CASE category WHEN 'windows' THEN 0 WHEN 'linux' THEN 1 WHEN 'bsd' THEN 2 ELSE 3 END, name`,
    )
    .all() as unknown as SourceRow[];
}

export function getSource(id: string): SourceRow | undefined {
  return db().prepare("SELECT * FROM sources WHERE id = ?").get(id) as unknown as
    | SourceRow
    | undefined;
}

export function upsertSource(source: {
  id: string;
  name: string;
  category: Category;
  homepage: string;
}): void {
  db()
    .prepare(
      `INSERT INTO sources (id, name, category, homepage)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, category = excluded.category, homepage = excluded.homepage`,
    )
    .run(source.id, source.name, source.category, source.homepage);
}

export function setSourceResult(
  id: string,
  status: "ok" | "error",
  error: string | null,
  fileCount: number,
): void {
  db()
    .prepare(
      "UPDATE sources SET last_run = ?, last_status = ?, last_error = ?, file_count = ? WHERE id = ?",
    )
    .run(new Date().toISOString(), status, error, fileCount, id);
}

export function setSourceEnabled(id: string, enabled: boolean): void {
  db().prepare("UPDATE sources SET enabled = ? WHERE id = ?").run(enabled ? 1 : 0, id);
}

/* --------------------------------------------------------------------- files */

export function upsertFile(file: IsoFile, now = new Date().toISOString()): FileRow {
  const id = fileId([
    file.sourceId,
    file.product,
    file.release,
    file.edition,
    file.arch,
    file.fileName,
  ]);

  db()
    .prepare(
      `INSERT INTO files (
        id, source_id, source_name, category, product, release, edition, arch,
        file_name, url, sha256, sha1, size, released_at, homepage, notes, discovered_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (source_id, product, release, edition, arch, file_name) DO UPDATE SET
        url = excluded.url,
        sha256 = COALESCE(excluded.sha256, files.sha256),
        sha1 = COALESCE(excluded.sha1, files.sha1),
        size = COALESCE(excluded.size, files.size),
        released_at = COALESCE(excluded.released_at, files.released_at),
        homepage = COALESCE(excluded.homepage, files.homepage),
        notes = COALESCE(excluded.notes, files.notes),
        source_name = excluded.source_name,
        category = excluded.category,
        updated_at = excluded.updated_at`,
    )
    .run(
      id,
      file.sourceId,
      file.sourceName,
      file.category,
      file.product,
      file.release,
      file.edition,
      file.arch,
      file.fileName,
      file.url,
      file.sha256 ?? null,
      file.sha1 ?? null,
      file.size ?? null,
      file.releasedAt ?? null,
      file.homepage ?? null,
      file.notes ?? null,
      now,
      now,
    );

  return db().prepare("SELECT * FROM files WHERE id = ?").get(id) as unknown as FileRow;
}

export function recalcLatest(sourceId: string): void {
  const rows = db()
    .prepare("SELECT id, product, edition, arch, release FROM files WHERE source_id = ?")
    .all(sourceId) as unknown as Pick<FileRow, "id" | "product" | "edition" | "arch" | "release">[];

  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = `${row.product}\u0000${row.edition}\u0000${row.arch}`;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  const latestIds: string[] = [];
  for (const list of groups.values()) {
    list.sort((a, b) => compareVersions(b.release, a.release));
    latestIds.push(list[0].id);
  }

  const update = db().prepare("UPDATE files SET is_latest = 0 WHERE source_id = ?");
  const mark = db().prepare("UPDATE files SET is_latest = 1 WHERE id = ?");
  update.run(sourceId);
  for (const id of latestIds) mark.run(id);
}

/** Removes entries the provider no longer lists (originals may have been deleted). Cached files stay. */
export function pruneSource(sourceId: string, keepIds: string[]): number {
  const statement = keepIds.length
    ? db().prepare(
        `DELETE FROM files WHERE source_id = ? AND cache_state != 'ready'
         AND id NOT IN (${keepIds.map(() => "?").join(",")})`,
      )
    : db().prepare("DELETE FROM files WHERE source_id = ? AND cache_state != 'ready'");
  const result = statement.run(sourceId, ...keepIds);
  return Number(result.changes ?? 0);
}

export function getFile(id: string): FileRow | undefined {  return db().prepare("SELECT * FROM files WHERE id = ?").get(id) as unknown as FileRow | undefined;
}

export function incrementDownloads(id: string): void {
  db().prepare("UPDATE files SET downloads = downloads + 1 WHERE id = ?").run(id);
}

export function setCacheState(
  id: string,
  state: FileRow["cache_state"],
  patch: Partial<Pick<FileRow, "cache_path" | "cache_bytes" | "cache_total" | "cache_error">> = {},
): void {
  const current = getFile(id);
  if (!current) return;
  db()
    .prepare(
      `UPDATE files SET cache_state = ?, cache_path = ?, cache_bytes = ?, cache_total = ?, cache_error = ?
       WHERE id = ?`,
    )
    .run(
      state,
      patch.cache_path ?? current.cache_path,
      patch.cache_bytes ?? current.cache_bytes,
      patch.cache_total ?? current.cache_total,
      patch.cache_error === undefined ? current.cache_error : patch.cache_error,
      id,
    );
}

export function listFiles(options: {
  category?: Category | "all";
  query?: string;
  latestOnly?: boolean;
} = {}): FileRow[] {
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (options.category && options.category !== "all") {
    clauses.push("category = ?");
    params.push(options.category);
  }
  if (options.query) {
    clauses.push("(product LIKE ? OR edition LIKE ? OR release LIKE ? OR file_name LIKE ?)");
    const like = `%${options.query}%`;
    params.push(like, like, like, like);
  }
  if (options.latestOnly) {
    clauses.push("is_latest = 1");
  }

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return db()
    .prepare(`SELECT * FROM files ${where} ORDER BY category, product, edition, arch, release DESC`)
    .all(...params) as unknown as FileRow[];
}

export function groupProducts(files: FileRow[]): ProductGroup[] {
  const map = new Map<string, ProductGroup>();
  for (const file of files) {
    const key = `${file.source_id}:${file.product}`;
    let group = map.get(key);
    if (!group) {
      group = {
        key,
        sourceId: file.source_id,
        sourceName: file.source_name,
        category: file.category,
        product: file.product,
        latestRelease: file.release,
        files: [],
        editions: [],
        arches: [],
        totalSize: 0,
        newest: file.released_at ?? file.updated_at,
      };
      map.set(key, group);
    }
    group.files.push(file);
    if (compareVersions(file.release, group.latestRelease) > 0) group.latestRelease = file.release;
    if (file.released_at && (!group.newest || file.released_at > group.newest)) {
      group.newest = file.released_at;
    }
    group.totalSize += file.size ?? 0;
  }

  const groups = [...map.values()];
  for (const group of groups) {
    group.files.sort(
      (a, b) =>
        compareVersions(b.release, a.release) ||
        a.edition.localeCompare(b.edition) ||
        a.arch.localeCompare(b.arch),
    );
    group.editions = unique(group.files.map((f) => f.edition));
    group.arches = unique(group.files.map((f) => f.arch)) as ProductGroup["arches"];
  }
  groups.sort((a, b) => a.product.localeCompare(b.product));
  return groups;
}

export function stats(): {
  files: number;
  products: number;
  sources: number;
  totalSize: number;
  cached: number;
  downloads: number;
  lastRefresh: string | null;
} {
  const row = db()
    .prepare(
      `SELECT COUNT(*) AS files, COUNT(DISTINCT source_id || ':' || product) AS products,
              COALESCE(SUM(size), 0) AS totalSize, COALESCE(SUM(downloads), 0) AS downloads,
              COALESCE(SUM(CASE WHEN cache_state = 'ready' THEN 1 ELSE 0 END), 0) AS cached
       FROM files`,
    )
    .get() as unknown as { files: number; products: number; totalSize: number; downloads: number; cached: number };
  const sourceRow = db().prepare("SELECT COUNT(*) AS n FROM sources").get() as unknown as { n: number };
  const last = db().prepare("SELECT MAX(last_run) AS last FROM sources").get() as unknown as {
    last: string | null;
  };
  return {
    files: Number(row.files),
    products: Number(row.products),
    sources: Number(sourceRow.n),
    totalSize: Number(row.totalSize),
    cached: Number(row.cached),
    downloads: Number(row.downloads),
    lastRefresh: last.last ?? null,
  };
}

/* ---------------------------------------------------------------------- jobs */

export function createJob(type: JobType, label: string, target: string | null = null): JobRow {
  const now = new Date().toISOString();
  const id = fileId([type, target, now, Math.random().toString(36)]);
  db()
    .prepare(
      `INSERT INTO jobs (id, type, target, label, status, progress, bytes, total, message, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'running', 0, 0, NULL, NULL, ?, ?)`,
    )
    .run(id, type, target, label, now, now);
  return getJob(id)!;
}

export function getJob(id: string): JobRow | undefined {
  return db().prepare("SELECT * FROM jobs WHERE id = ?").get(id) as unknown as JobRow | undefined;
}

export function updateJob(
  id: string,
  patch: Partial<Pick<JobRow, "status" | "progress" | "bytes" | "total" | "message" | "label">>,
): void {
  const current = getJob(id);
  if (!current) return;
  db()
    .prepare(
      `UPDATE jobs SET status = ?, progress = ?, bytes = ?, total = ?, message = ?, label = ?, updated_at = ?
       WHERE id = ?`,
    )
    .run(
      patch.status ?? current.status,
      patch.progress ?? current.progress,
      patch.bytes ?? current.bytes,
      patch.total === undefined ? current.total : patch.total,
      patch.message === undefined ? current.message : patch.message,
      patch.label ?? current.label,
      new Date().toISOString(),
      id,
    );
}

export function listJobs(limit = 25): JobRow[] {
  return db()
    .prepare("SELECT * FROM jobs ORDER BY created_at DESC LIMIT ?")
    .all(limit) as unknown as JobRow[];
}

export function failStaleJobs(): void {
  db()
    .prepare(
      `UPDATE jobs SET status = 'error', message = COALESCE(message, 'Abgebrochen'), updated_at = ?
       WHERE status = 'running' AND updated_at < ?`,
    )
    .run(new Date().toISOString(), new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString());
}
