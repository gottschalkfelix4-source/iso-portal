import { fetchText } from "../util";

export const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** Parses `SHA256SUMS`-style files: "<hash>  <file>" or "<hash> *<file>". */
export function parseSums(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^([a-f0-9]{64})\s+\*?(.+)$/i);
    if (match) map.set(match[2].trim(), match[1].toLowerCase());
  }
  return map;
}

/** Parses "<hash>  file" listings where the hash comes first (Debian/Ubuntu style). */
export function parseBsdSums(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const raw of text.split(/\r?\n/)) {
    const match = raw.trim().match(/^SHA256\s+\((.+)\)\s*=\s*([a-f0-9]{64})$/i);
    if (match) map.set(match[1].trim(), match[2].toLowerCase());
  }
  return map;
}

/** Reads an Apache/nginx directory listing and returns folder names matching a pattern. */
export function dirNames(html: string, pattern: RegExp): string[] {
  const names: string[] = [];
  for (const match of html.matchAll(/href="([^"?#]+)\/"/g)) {
    if (pattern.test(match[1])) names.push(match[1].replace(/\/$/, ""));
  }
  return [...new Set(names)];
}

/** Reads a directory listing and returns file names. */
export function fileNames(html: string, pattern: RegExp): string[] {
  const names: string[] = [];
  for (const match of html.matchAll(/href="([^"?#]+)"/g)) {
    const name = decodeURIComponent(match[1]);
    if (/\.iso$/i.test(name) && pattern.test(name)) names.push(name);
  }
  return [...new Set(names)];
}

export async function get(url: string, timeoutMs = 20000): Promise<string> {
  return fetchText(
    url,
    { headers: { "user-agent": UA, "accept-language": "en-US,en;q=0.9" } },
    timeoutMs,
  );
}
