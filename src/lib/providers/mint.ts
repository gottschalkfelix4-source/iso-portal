import type { IsoFile, Provider } from "../types";
import { compareVersions, mapLimit, probeUrl } from "../util";
import { dirNames, get, parseSums } from "./common";

const BASE = "https://mirrors.edge.kernel.org/linuxmint/stable/";

export const mintProvider: Provider = {
  id: "mint",
  name: "Linux Mint",
  category: "linux",
  homepage: "https://linuxmint.com/download.php",
  description: "Cinnamon, MATE und XFCE – einsteigerfreundliches Desktop-Linux.",
  async list() {
    const html = await get(BASE);
    const versions = dirNames(html, /^\d+\.\d+$/)
      .sort((a, b) => compareVersions(b, a))
      .slice(0, 2);

    const files: IsoFile[] = [];

    for (const version of versions) {
      let sums: Map<string, string>;
      try {
        sums = parseSums(await get(`${BASE}${version}/sha256sum.txt`));
      } catch {
        continue;
      }

      const candidates = [...sums.keys()].filter((name) => /-64bit\.iso$/.test(name));
      const probed = await mapLimit(candidates, 4, async (name) => ({
        name,
        probe: await probeUrl(`${BASE}${version}/${name}`),
      }));

      for (const { name, probe } of probed) {
        const edition = name.match(/linuxmint-[\d.]+-(cinnamon|mate|xfce)-64bit\.iso/)?.[1] ?? "Edition";
        files.push({
          sourceId: "mint",
          sourceName: "Linux Mint",
          category: "linux",
          product: "Linux Mint",
          release: version,
          edition: edition.charAt(0).toUpperCase() + edition.slice(1),
          arch: "x86_64",
          fileName: name,
          url: `${BASE}${version}/${name}`,
          sha256: sums.get(name) ?? null,
          size: probe.size,
          releasedAt: null,
          homepage: "https://linuxmint.com/download.php",
        });
      }
    }

    return files;
  },
};
