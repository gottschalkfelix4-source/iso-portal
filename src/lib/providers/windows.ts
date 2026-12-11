import type { IsoFile, Provider } from "../types";
import { probeUrl } from "../util";
import { get } from "./common";

const EVAL_PRODUCTS = [
  { slug: "windows-11-enterprise", product: "Windows 11 Enterprise" },
  { slug: "windows-server-2025", product: "Windows Server 2025" },
];

const PREFERRED_LANGS = ["de-DE", "en-US"];

/**
 * Microsofts Evaluation Center veröffentlicht direkte, offizielle CDN-Links
 * (go.microsoft.com/fwlink → software.download.prss.microsoft.com).
 * Diese sind ohne Bot-Prüfung abrufbar, anders als die Consumer-ISO-Seite.
 */
async function listEvalCentre(): Promise<IsoFile[]> {
  const files: IsoFile[] = [];

  for (const item of EVAL_PRODUCTS) {
    const html = await get(`https://www.microsoft.com/en-us/evalcenter/download-${item.slug}`, 25000);
    const anchors = html.match(/<a\b[^>]*>/g) || [];

    const entries: { label: string; href: string; lang: string; edition: string }[] = [];
    for (const anchor of anchors) {
      const label = anchor.match(/aria-label="([^"]*)"/)?.[1];
      const href = anchor.match(/href="([^"]*)"/)?.[1];
      if (!label || !href) continue;
      if (!/ISO/i.test(label) || !/fwlink/i.test(href)) continue;

      const lang = label.match(/\(([a-z]{2}-[A-Z]{2})\)/)?.[1] ?? "en-US";
      if (!PREFERRED_LANGS.includes(lang)) continue;

      entries.push({
        label,
        href: href.replace(/&amp;/g, "&"),
        lang,
        edition: /server/i.test(item.slug)
          ? "Server"
          : /LTSC/i.test(label)
            ? "Enterprise LTSC"
            : "Enterprise",
      });
    }

    for (const entry of entries) {
      const probe = await probeUrl(entry.href, 20000);
      if (!probe.fileName && !probe.size) continue;

      const fileName = probe.fileName || `${item.product}-${entry.lang}.iso`;
      const { release, note } = releaseFromFileName(fileName);
      const language = entry.lang === "de-DE" ? "DE" : "EN";

      files.push({
        sourceId: "windows",
        sourceName: "Microsoft",
        category: "windows",
        product: item.product,
        release,
        edition: `${entry.edition} (${language})`,
        arch: "x86_64",
        fileName,
        url: entry.href,
        sha256: null,
        size: probe.size,
        releasedAt: null,
        homepage: "https://www.microsoft.com/en-us/evalcenter/",
        notes: [
          note,
          entry.lang === "de-DE" ? "Deutsch" : "Englisch",
          "Evaluierung (90 Tage)",
        ]
          .filter(Boolean)
          .join(" · "),
      });
    }
  }

  return files;
}

function releaseFromFileName(name: string): { release: string; note?: string } {
  const build = name.match(/^(\d{5})\.(\d+)/);
  const halfYear = name.match(/(\d{2})h([12])/i);

  if (/ltsc/i.test(name)) {
    const known: Record<string, string> = { "26100": "24H2 LTSC", "19044": "21H2 LTSC" };
    return {
      release: build ? known[build[1]] ?? `LTSC ${build[1]}` : "LTSC",
      note: build ? `Build ${build[1]}.${build[2]}` : undefined,
    };
  }
  if (/SERVER_EVAL/i.test(name)) {
    return { release: "2025", note: build ? `Build ${build[1]}.${build[2]}` : undefined };
  }
  if (halfYear) {
    return { release: `${halfYear[1]}H${halfYear[2]}`, note: build ? `Build ${build[1]}` : undefined };
  }
  if (build) return { release: `Build ${build[1]}`, note: undefined };
  return { release: "aktuell" };
}

/** Sentinel-geschützte Consumer-ISOs (Windows 11/10 Home & Pro). */
async function listConsumer(): Promise<IsoFile[]> {
  const session = (crypto.randomUUID().replace(/-/g, "").toUpperCase() + "0".repeat(32)).slice(0, 32);
  await fetch(`https://vlscppe.microsoft.com/fp/tags.js?org_id=y6jn8c31&session_id=${session}`, {
    headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
  }).catch(() => undefined);

  const editions = [3321, 3113];
  const files: IsoFile[] = [];

  for (const editionId of editions) {
    const skuUrl =
      `https://www.microsoft.com/software-download-connector/api/getskuinformationbyproductedition` +
      `?profile=606624d44113&ProductEditionId=${editionId}&SKU=undefined&friendlyFileName=undefined` +
      `&Locale=en-US&sessionID=${session}`;
    const res = await fetch(skuUrl, {
      headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", accept: "application/json" },
    });
    if (!res.ok) continue;
    const parsed = JSON.parse(await res.json()) as {
      Skus?: { Id: string; Language: string; ProductDisplayName: string }[];
    };
    const skus = parsed.Skus ?? [];
    const german = skus.find((s) => s.Language === "German") ?? skus.find((s) => s.Language === "English");
    if (!german) continue;

    const linkUrl =
      `https://www.microsoft.com/software-download-connector/api/GetProductDownloadLinksBySku` +
      `?profile=606624d44113&productEditionId=${editionId}&SKU=${german.Id}` +
      `&friendlyFileName=undefined&Locale=en-US&sessionID=${session}`;
    const linkRes = await fetch(linkUrl, {
      headers: {
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        accept: "application/json",
        referer: "https://www.microsoft.com/en-us/software-download/windows11",
      },
    });
    const body = await linkRes.text();
    const inner = body.startsWith('"') ? JSON.parse(body) : body;
    const data = JSON.parse(inner) as {
      Errors?: { Key: string }[];
      ProductDownloadOptions?: { Uri: string; Language?: string }[];
    };
    if (data.Errors?.length) {
      throw new Error(`Microsoft blockiert Consumer-ISOs: ${data.Errors[0].Key}`);
    }
    for (const option of data.ProductDownloadOptions ?? []) {
      const uri = option.Uri;
      if (!uri) continue;
      const fileName = decodeURIComponent(uri.split("/").pop()?.split("?")[0] || "windows.iso");
      files.push({
        sourceId: "windows",
        sourceName: "Microsoft",
        category: "windows",
        product: "Windows 11",
        release: releaseFromFileName(fileName).release,
        edition: "Consumer ISO",
        arch: "x86_64",
        fileName,
        url: uri,
        sha256: null,
        size: null,
        releasedAt: null,
        homepage: "https://www.microsoft.com/software-download/windows11",
        notes: "Direkt von Microsoft",
      });
    }
  }

  return files;
}

export const windowsProvider: Provider = {
  id: "windows",
  name: "Microsoft Windows",
  category: "windows",
  homepage: "https://www.microsoft.com/en-us/evalcenter/",
  description: "Windows 11 Enterprise, LTSC und Server 2025 – offizielle Microsoft-Links.",
  async list() {
    const files = await listEvalCentre();
    // Consumer-ISOs sind oft durch Microsofts Sentinel-Bot-Schutz gesperrt.
    try {
      files.push(...(await listConsumer()));
    } catch {
      // Erwartet: Evaluation-Center-Downloads bleiben verfügbar.
    }
    return files;
  },
};
