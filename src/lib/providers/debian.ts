import type { Arch, IsoFile, Provider } from "../types";
import { mapLimit, probeUrl } from "../util";
import { get, parseSums } from "./common";

const BASE = "https://cdimage.debian.org/debian-cd/current";

const EDITIONS = [
  { dir: "iso-cd", suffix: "-netinst.iso", label: "Netinst" },
  { dir: "iso-dvd", suffix: "-DVD-1.iso", label: "DVD-1 (komplett)" },
];

export const debianProvider: Provider = {
  id: "debian",
  name: "Debian",
  category: "linux",
  homepage: "https://www.debian.org/download",
  description: "Debian Netinst und DVD-1 für x64 und ARM64.",
  async list() {
    const files: IsoFile[] = [];

    for (const archName of ["amd64", "arm64"] as const) {
      for (const edition of EDITIONS) {
        let sums: Map<string, string>;
        try {
          sums = parseSums(await get(`${BASE}/${archName}/${edition.dir}/SHA256SUMS`));
        } catch {
          continue;
        }

        const candidates = [...sums.keys()].filter(
          (name) => /^debian-\d[\d.]*-[a-z0-9-]+\.iso$/i.test(name) && name.endsWith(edition.suffix),
        );

        const probed = await mapLimit(candidates, 4, async (name) => ({
          name,
          probe: await probeUrl(`${BASE}/${archName}/${edition.dir}/${name}`),
        }));

        for (const { name, probe } of probed) {
          const version = name.match(/^debian-([\d.]+)-/)?.[1] ?? "aktuell";
          const arch: Arch = archName === "arm64" ? "aarch64" : "x86_64";
          files.push({
            sourceId: "debian",
            sourceName: "Debian",
            category: "linux",
            product: "Debian",
            release: version,
            edition: edition.label,
            arch,
            fileName: name,
            url: `${BASE}/${archName}/${edition.dir}/${name}`,
            sha256: sums.get(name) ?? null,
            size: probe.size,
            releasedAt: null,
            homepage: "https://www.debian.org/download",
          });
        }
      }
    }

    return files;
  },
};
