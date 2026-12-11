import type { Arch, IsoFile, Provider } from "../types";
import { compareVersions } from "../util";
import { get } from "./common";

interface FedoraEntry {
  version: string;
  arch: string;
  link: string;
  variant: string;
  subvariant: string;
  sha256: string;
  size: string;
}

const EDITIONS = ["Workstation", "KDE", "Server", "Silverblue", "Sway-Atomic"];

export const fedoraProvider: Provider = {
  id: "fedora",
  name: "Fedora",
  category: "linux",
  homepage: "https://fedoraproject.org/workstation/",
  description: "Fedora Workstation, KDE, Server und Atomic-Desktops.",
  async list() {
    const entries = JSON.parse(await get("https://fedoraproject.org/releases.json")) as FedoraEntry[];

    const stable = entries.filter(
      (entry) =>
        entry.link?.endsWith(".iso") &&
        !/beta|rawhide|nightly/i.test(entry.version) &&
        EDITIONS.includes(entry.variant),
    );

    const versions = [...new Set(stable.map((entry) => entry.version))]
      .sort((a, b) => compareVersions(b, a))
      .slice(0, 2);

    const files: IsoFile[] = [];
    for (const entry of stable) {
      if (!versions.includes(entry.version)) continue;
      const arch: Arch = entry.arch === "aarch64" ? "aarch64" : entry.arch === "x86_64" ? "x86_64" : "other";
      if (arch === "other") continue;
      const fileName = decodeURIComponent(entry.link.split("/").pop() || `${entry.variant}.iso`);
      const edition =
        entry.variant === "Server"
          ? fileName.includes("-dvd-")
            ? "Server (DVD)"
            : "Server (Netinst)"
          : entry.variant;
      files.push({
        sourceId: "fedora",
        sourceName: "Fedora",
        category: "linux",
        product: "Fedora",
        release: entry.version,
        edition,
        arch,
        fileName,
        url: entry.link,
        sha256: entry.sha256 ?? null,
        size: entry.size ? Number(entry.size) : null,
        releasedAt: null,
        homepage: "https://fedoraproject.org/workstation/",
      });
    }

    return files;
  },
};
