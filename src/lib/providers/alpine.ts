import { parse as parseYaml } from "yaml";
import type { Arch, IsoFile, Provider } from "../types";
import { get } from "./common";

interface AlpineRelease {
  title: string;
  branch: string;
  arch: string;
  version: string;
  flavor: string;
  file: string;
  date?: string;
  size?: number;
  sha256?: string;
}

const WANTED = ["Standard", "Extended", "Virtual", "Raspberry Pi"];
const ARCHS = ["x86_64", "aarch64"] as const;

export const alpineProvider: Provider = {
  id: "alpine",
  name: "Alpine Linux",
  category: "linux",
  homepage: "https://alpinelinux.org/downloads/",
  description: "Kleine, schnelle Installations-ISOs – ideal für VMs und Container.",
  async list() {
    const files: IsoFile[] = [];

    for (const archName of ARCHS) {
      const base = `https://dl-cdn.alpinelinux.org/alpine/latest-stable/releases/${archName}`;
      const yamlText = await get(`${base}/latest-releases.yaml`);
      const releases = parseYaml(yamlText) as AlpineRelease[];
      if (!Array.isArray(releases)) continue;

      for (const release of releases) {
        if (!release.file?.endsWith(".iso")) continue;
        if (!WANTED.some((title) => release.title.startsWith(title))) continue;

        const arch: Arch = archName === "aarch64" ? "aarch64" : "x86_64";
        files.push({
          sourceId: "alpine",
          sourceName: "Alpine Linux",
          category: "linux",
          product: "Alpine Linux",
          release: release.version,
          edition: release.title,
          arch,
          fileName: release.file,
          url: `${base}/${release.file}`,
          sha256: release.sha256 ?? null,
          size: release.size ?? null,
          releasedAt: release.date ?? null,
          homepage: "https://alpinelinux.org/downloads/",
        });
      }
    }

    return files;
  },
};
