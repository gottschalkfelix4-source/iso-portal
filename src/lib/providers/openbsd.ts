import type { Arch, IsoFile, Provider } from "../types";
import { compareVersions, mapLimit, probeUrl } from "../util";
import { dirNames, get, parseBsdSums } from "./common";

const BASE = "https://cdn.openbsd.org/pub/OpenBSD/";

export const openbsdProvider: Provider = {
  id: "openbsd",
  name: "OpenBSD",
  category: "bsd",
  homepage: "https://www.openbsd.org/faq/faq4.html",
  description: "OpenBSD Installations-ISOs, sicherheitsorientiert und schlank.",
  async list() {
    const html = await get(BASE);
    const versions = dirNames(html, /^\d\.\d$/)
      .sort((a, b) => compareVersions(b, a))
      .slice(0, 2);

    const files: IsoFile[] = [];

    for (const version of versions) {
      for (const archName of ["amd64", "arm64"] as const) {
        let sums: Map<string, string>;
        try {
          sums = parseBsdSums(await get(`${BASE}${version}/${archName}/SHA256`));
        } catch {
          continue;
        }

        const isoNames = [...sums.keys()].filter((name) => /^install\d+\.iso$/.test(name));
        const probed = await mapLimit(isoNames, 3, async (name) => ({
          name,
          probe: await probeUrl(`${BASE}${version}/${archName}/${name}`),
        }));

        for (const { name, probe } of probed) {
          const arch: Arch = archName === "arm64" ? "aarch64" : "x86_64";
          files.push({
            sourceId: "openbsd",
            sourceName: "OpenBSD",
            category: "bsd",
            product: "OpenBSD",
            release: version,
            edition: "Install",
            arch,
            fileName: name,
            url: `${BASE}${version}/${archName}/${name}`,
            sha256: sums.get(name) ?? null,
            size: probe.size,
            releasedAt: null,
            homepage: "https://www.openbsd.org/faq/faq4.html",
          });
        }
      }
    }

    return files;
  },
};
