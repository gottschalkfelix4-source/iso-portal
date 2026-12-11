export type Category = "windows" | "linux" | "bsd" | "other";

export type Arch = "x86_64" | "aarch64" | "riscv64" | "i686" | "other";

export interface IsoFile {
  sourceId: string;
  sourceName: string;
  category: Category;
  product: string;
  release: string;
  edition: string;
  arch: Arch;
  fileName: string;
  url: string;
  sha256?: string | null;
  sha1?: string | null;
  size?: number | null;
  releasedAt?: string | null;
  homepage?: string | null;
  notes?: string | null;
}

export interface Provider {
  id: string;
  name: string;
  category: Category;
  homepage: string;
  description: string;
  /** Läuft der Katalog bei jedem Durchlauf exakt mit? Standard: true. */
  prune?: boolean;
  list(): Promise<IsoFile[]>;
}

export type CacheState = "none" | "queued" | "downloading" | "ready" | "error";

export interface FileRow {
  id: string;
  source_id: string;
  source_name: string;
  category: Category;
  product: string;
  release: string;
  edition: string;
  arch: Arch;
  file_name: string;
  url: string;
  sha256: string | null;
  sha1: string | null;
  size: number | null;
  released_at: string | null;
  homepage: string | null;
  notes: string | null;
  is_latest: number;
  discovered_at: string;
  updated_at: string;
  downloads: number;
  cache_state: CacheState;
  cache_path: string | null;
  cache_bytes: number;
  cache_total: number | null;
  cache_error: string | null;
}

export type JobType = "refresh" | "cache";
export type JobStatus = "running" | "done" | "error";

export interface JobRow {
  id: string;
  type: JobType;
  target: string | null;
  label: string;
  status: JobStatus;
  progress: number;
  bytes: number;
  total: number | null;
  message: string | null;
  created_at: string;
  updated_at: string;
}

export interface SourceRow {
  id: string;
  name: string;
  category: Category;
  homepage: string;
  enabled: number;
  last_run: string | null;
  last_status: "ok" | "error" | null;
  last_error: string | null;
  file_count: number;
}

export interface ProductGroup {
  key: string;
  sourceId: string;
  sourceName: string;
  category: Category;
  product: string;
  latestRelease: string;
  files: FileRow[];
  editions: string[];
  arches: Arch[];
  totalSize: number;
  newest: string | null;
}
