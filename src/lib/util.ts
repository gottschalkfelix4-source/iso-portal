import { createHash } from "node:crypto";

export function compareVersions(a: string, b: string): number {
  const na = (a.match(/\d+/g) || []).map(Number);
  const nb = (b.match(/\d+/g) || []).map(Number);
  for (let i = 0; i < Math.max(na.length, nb.length); i++) {
    const x = na[i] ?? 0;
    const y = nb[i] ?? 0;
    if (x !== y) return x - y;
  }
  return a.localeCompare(b);
}

export function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

export function fileId(parts: (string | null | undefined)[]): string {
  return createHash("sha1")
    .update(parts.map((p) => p ?? "").join("\u0000"))
    .digest("hex")
    .slice(0, 20);
}

export function humanSize(bytes?: number | null): string {
  if (bytes == null || bytes <= 0) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value >= 100 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

export function archLabel(arch: string): string {
  switch (arch) {
    case "x86_64":
      return "x64";
    case "aarch64":
      return "ARM64";
    case "i686":
      return "x86";
    case "riscv64":
      return "RISC-V";
    default:
      return arch;
  }
}

export function categoryLabel(category: string): string {
  switch (category) {
    case "windows":
      return "Windows";
    case "linux":
      return "Linux";
    case "bsd":
      return "BSD";
    default:
      return "Weitere";
  }
}

export function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("de-DE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("de-DE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Fetches a URL with a timeout and a browser-ish user agent. */
export async function fetchText(
  url: string,
  init: RequestInit = {},
  timeoutMs = 20000,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        ...(init.headers || {}),
      },
    });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText} für ${url}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchJson<T>(url: string, timeoutMs = 20000): Promise<T> {
  return JSON.parse(await fetchText(url, { headers: { accept: "application/json" } }, timeoutMs)) as T;
}

/** Reads a remote file's size and name without downloading it. */
export async function probeUrl(
  url: string,
  timeoutMs = 12000,
): Promise<{ size: number | null; fileName: string | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
    });
    const disposition = res.headers.get("content-disposition") || "";
    const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
    const length = res.headers.get("content-length");
    return {
      size: length ? Number(length) : null,
      fileName: match ? decodeURIComponent(match[1]) : null,
    };
  } catch {
    return { size: null, fileName: null };
  } finally {
    clearTimeout(timer);
  }
}

/** Runs async tasks with a fixed concurrency limit. */
export async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      out[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return out;
}

export function slug(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s.-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
