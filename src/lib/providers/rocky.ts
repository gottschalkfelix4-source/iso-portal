import type { Arch, IsoFile, Provider } from "../types";
import { get } from "./common";

const BASE = "https://dl.rockylinux.org/pub/rocky";

function parseChecksum(text: string): { sha256: Map<string, string>; sizes: Map<string, number> } {
  const sha256 = new Map<string, string>();
  const sizes = new Map<string, number>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const sizeMatch = line.match(/^#\s+(\S+\.iso):\s+(\d+)\s+bytes$/i);
    if (sizeMatch) sizes.set(sizeMatch[1], Number(sizeMatch[2]));
    const hashMatch = line.match(/^SHA256\s+\((.+)\)\s*=\s*([a-f0-9]{64})$/i);
    if (hashMatch) sha256.set(hashMatch[1], hashMatch[2].toLowerCase());
  }
  return { sha256, sizes };
}

export const rockyProvider: Provider = {
  id: "rocky",
  name: "Rocky Linux",
  category: "linux",
  homepage: "https://rockylinux.org/download",
  description: "Enterprise-Linux als RHEL-Alternative, Minimal und DVD.",
  async list() {
    const files: IsoFile[] = [];

    for (const major of ["10", "9"]) {
      for (const archName of ["x86_64", "aarch64"] as const) {
        let checksumText: string;
        try {
          checksumText = await get(`${BASE}/${major}/isos/${archName}/CHECKSUM`);
        } catch {
          continue;
        }
        const { sha256, sizes } = parseChecksum(checksumText);

        // CHECKSUM listet denselben Build mehrfach (latest, datiert, versioniert).
        const picked = new Map<string, { name: string; hash: string }>();
        const score = (name: string) =>
          /^Rocky-\d+\.\d+-/.test(name) && !/\d{8}/.test(name) ? 3 : /-latest-/.test(name) ? 2 : 1;

        for (const [name, hash] of sha256) {
          const edition = /-minimal\.iso$/i.test(name)
            ? "Minimal"
            : /-dvd\.iso$/i.test(name)
              ? "DVD (vollständig)"
              : null;
          if (!edition) continue;
          const key = `${edition}|${archName}`;
          const current = picked.get(key);
          if (!current || score(name) > score(current.name)) picked.set(key, { name, hash });
        }

        for (const { name, hash } of picked.values()) {
          const arch: Arch = archName === "aarch64" ? "aarch64" : "x86_64";
          const edition = name.includes("-minimal.iso") ? "Minimal" : "DVD (vollständig)";
          const release = name.match(/^Rocky-([\d.]+)-/)?.[1] ?? major;
          files.push({
            sourceId: "rocky",
            sourceName: "Rocky Linux",
            category: "linux",
            product: "Rocky Linux",
            release,
            edition,
            arch,
            fileName: name,
            url: `${BASE}/${major}/isos/${archName}/${name}`,
            sha256: hash,
            size: sizes.get(name) ?? null,
            releasedAt: null,
            homepage: "https://rockylinux.org/download",
          });
        }
      }
    }

    return files;
  },
};
