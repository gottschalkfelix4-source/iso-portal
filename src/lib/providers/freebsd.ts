import type { IsoFile, Provider } from "../types";
import { compareVersions, mapLimit, probeUrl } from "../util";
import { dirNames, fileNames, get, parseBsdSums } from "./common";

const BASE = "https://download.freebsd.org/releases/amd64/amd64/ISO-IMAGES/";

export const freebsdProvider: Provider = {
  id: "freebsd",
  name: "FreeBSD",
  category: "bsd",
  homepage: "https://www.freebsd.org/where/",
  description: "FreeBSD Installations-ISOs (Disc 1 und Bootonly).",
  async list() {
    const html = await get(BASE);
    const versions = dirNames(html, /^\d+\.\d+$/)
      .sort((a, b) => compareVersions(b, a))
      .slice(0, 2);

    const files: IsoFile[] = [];
    let found = 0;

    for (const version of versions) {
      if (found >= 2) break;

      const dirUrl = `${BASE}${version}/`;
      let listing: string;
      try {
        listing = await get(dirUrl);
      } catch {
        continue;
      }

      // Pre-Releases (RC/BETA) werden übersprungen: nur echte Releases.
      const isoFiles = fileNames(listing, /-RELEASE-amd64-(disc1|bootonly)\.iso$/);
      if (isoFiles.length === 0) continue;
      found++;

      let sums = new Map<string, string>();
      try {
        sums = parseBsdSums(await get(`${dirUrl}CHECKSUM.SHA256-FreeBSD-${version}-RELEASE-amd64`));
      } catch {
        // Prüfsummen sind optional.
      }

      const probed = await mapLimit(isoFiles, 4, async (name) => ({
        name,
        probe: await probeUrl(`${dirUrl}${name}`),
      }));

      for (const { name, probe } of probed) {
        const edition = /-disc1\.iso$/.test(name) ? "Disc 1 (vollständig)" : "Bootonly";
        files.push({
          sourceId: "freebsd",
          sourceName: "FreeBSD",
          category: "bsd",
          product: "FreeBSD",
          release: version,
          edition,
          arch: "x86_64",
          fileName: name,
          url: `${dirUrl}${name}`,
          sha256: sums.get(name) ?? null,
          size: probe.size,
          releasedAt: null,
          homepage: "https://www.freebsd.org/where/",
        });
      }
    }

    return files;
  },
};
