import type { Arch, IsoFile, Provider } from "../types";
import { compareVersions, mapLimit, probeUrl } from "../util";
import { get, parseSums } from "./common";

const BASE = "https://releases.ubuntu.com";

const EDITIONS: Record<string, string> = {
  desktop: "Desktop",
  "live-server": "Live Server",
};

export const ubuntuProvider: Provider = {
  id: "ubuntu",
  name: "Ubuntu",
  category: "linux",
  homepage: "https://ubuntu.com/download",
  description: "Ubuntu Desktop und Live Server, aktuelle und vorherige Releases.",
  async list() {
    const html = await get(`${BASE}/`);
    const rows: { version: string; date: string }[] = [];
    const rowRe =
      /href="(\d{2}\.\d{2}(?:\.\d+)?)\/">[^<]*<\/a><\/td><td align="right">([0-9]{4}-[0-9]{2}-[0-9]{2})/g;
    for (const match of html.matchAll(rowRe)) {
      rows.push({ version: match[1], date: match[2] });
    }

    // Eine Zeile pro Release-Linie (z. B. 24.04) mit dem neuesten Patchstand.
    const byLine = new Map<string, { version: string; date: string }>();
    for (const row of rows) {
      const line = row.version.split(".").slice(0, 2).join(".");
      const current = byLine.get(line);
      if (!current || compareVersions(row.version, current.version) > 0) byLine.set(line, row);
    }

    const lines = [...byLine.values()]
      .sort((a, b) => compareVersions(b.version, a.version))
      .slice(0, 3);

    const files: IsoFile[] = [];
    for (const line of lines) {
      let sums: Map<string, string>;
      try {
        sums = parseSums(await get(`${BASE}/${line.version}/SHA256SUMS`));
      } catch {
        continue;
      }

      const candidates = [...sums.keys()].filter((name) => {
        const match = name.match(/^ubuntu-[\d.]+-(desktop|live-server)-(amd64|arm64)\.iso$/);
        return Boolean(match);
      });

      // Pro Edition/Arch nur eine Datei: der höchste Patchstand gewinnt.
      const chosen = new Map<string, string>();
      for (const name of candidates) {
        const match = name.match(/^ubuntu-([\d.]+)-(desktop|live-server)-(amd64|arm64)\.iso$/);
        if (!match) continue;
        const key = `${match[2]}|${match[3]}`;
        const current = chosen.get(key);
        if (!current || compareVersions(match[1], current.match(/^ubuntu-([\d.]+)-/)?.[1] ?? "0") > 0) {
          chosen.set(key, name);
        }
      }

      const probed = await mapLimit([...chosen.values()], 6, async (name) => ({
        name,
        probe: await probeUrl(`${BASE}/${line.version}/${name}`),
      }));

      for (const { name, probe } of probed) {
        const match = name.match(/^ubuntu-[\d.]+-(desktop|live-server)-(amd64|arm64)\.iso$/);
        if (!match) continue;
        const arch: Arch = match[2] === "arm64" ? "aarch64" : "x86_64";
        files.push({
          sourceId: "ubuntu",
          sourceName: "Ubuntu",
          category: "linux",
          product: "Ubuntu",
          release: line.version,
          edition: EDITIONS[match[1]] ?? match[1],
          arch,
          fileName: name,
          url: `${BASE}/${line.version}/${name}`,
          sha256: sums.get(name) ?? null,
          size: probe.size,
          releasedAt: line.date,
          homepage: "https://ubuntu.com/download",
        });
      }
    }

    return files;
  },
};
