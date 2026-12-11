import type { IsoFile, Provider } from "../types";
import { compareVersions, mapLimit, probeUrl } from "../util";
import { get } from "./common";

interface ArchRelease {
  version: string;
  release_date?: string;
  iso_url?: string;
  iso?: string;
  sha256_sum?: string;
  sha256?: string;
}

interface ArchFeed {
  releases?: ArchRelease[];
}

export const archProvider: Provider = {
  id: "arch",
  name: "Arch Linux",
  category: "linux",
  homepage: "https://archlinux.org/download/",
  description: "Rolling-Release-ISOs mit Signatur und Prüfsumme.",
  async list() {
    const feed = JSON.parse(await get("https://archlinux.org/releng/releases/json/")) as ArchFeed;
    const releases = (feed.releases ?? [])
      .filter((release) => release.version)
      .sort((a, b) => compareVersions(b.version, a.version))
      .slice(0, 3);

    return mapLimit(releases, 3, async (release): Promise<IsoFile> => {
      const fileName = `archlinux-${release.version}-x86_64.iso`;
      // archlinux.org/iso liefert für automatisierte Clients 403 – der offizielle
      // Geo-Mirror (pkgbuild.com) liefert dieselbe Datei mit Größe.
      const url = release.iso_url?.startsWith("http")
        ? release.iso_url
        : `https://geo.mirror.pkgbuild.com/iso/${release.version}/${fileName}`;
      const probe = await probeUrl(url);
      const retry = probe.size ? probe : await probeUrl(url, 20000);
      const finalProbe = retry.size ? retry : probe;
      return {
        sourceId: "arch",
        sourceName: "Arch Linux",
        category: "linux",
        product: "Arch Linux",
        release: release.version,
        edition: "Installations-ISO",
        arch: "x86_64",
        fileName,
        url,
        sha256: release.sha256_sum ?? release.sha256 ?? null,
        size: finalProbe.size,
        releasedAt: release.release_date ?? null,
        homepage: "https://archlinux.org/download/",
        notes: "PGP-signiert (archlinux-<version>-x86_64.iso.sig)",
      };
    });
  },
};
