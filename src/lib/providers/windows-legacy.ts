import type { Arch, IsoFile, Provider } from "../types";
import { fetchJson, mapLimit } from "../util";

/**
 * Microsoft stellt viele ältere Versionen nicht mehr zum Download bereit.
 * Diese Einträge verweisen auf das Internet Archive, das die Images
 * öffentlich archiviert. Es sind keine offiziellen Microsoft-Downloads.
 */

interface LegacyEntry {
  product: string;
  release: string;
  edition: string;
  arch: Arch;
  item: string;
  file: string;
}

const ITEMS: LegacyEntry[] = [
  // Windows 95 OSR 2.1
  {
    product: "Windows 95",
    release: "95 OSR2.1",
    edition: "OSR 2.1 (EN)",
    arch: "i686",
    item: "windows_95_osr_2.1_en-de-ru-tr_with_boot_floppy_disks",
    file: "Windows 95 OSR 2.1 (v4.00.950B) [English] with USB.iso",
  },
  {
    product: "Windows 95",
    release: "95 OSR2.1",
    edition: "OSR 2.1 (DE)",
    arch: "i686",
    item: "windows_95_osr_2.1_en-de-ru-tr_with_boot_floppy_disks",
    file: "Windows 95 OSR 2.1 (v4.00.950B) [German] with USB.iso",
  },

  // Windows 98 Second Edition
  {
    product: "Windows 98 SE",
    release: "98 SE",
    edition: "Second Edition (EN)",
    arch: "i686",
    item: "windows_98_second_edition-en-de-ru-tr_with_boot_floppy_disks",
    file: "Windows 98 Second Edition (4.10.2222A) [English].iso",
  },
  {
    product: "Windows 98 SE",
    release: "98 SE",
    edition: "Second Edition (DE)",
    arch: "i686",
    item: "windows_98_second_edition-en-de-ru-tr_with_boot_floppy_disks",
    file: "Windows 98 Second Edition (4.10.2222A) [German].iso",
  },

  // Windows ME
  {
    product: "Windows ME",
    release: "ME 4.90",
    edition: "Millennium (EN)",
    arch: "i686",
    item: "windows_me_final_oem_en-de-ru-tr_x86",
    file: "en_windows_me_4.90.3000.0_final_oem-(R).iso",
  },
  {
    product: "Windows ME",
    release: "ME 4.90",
    edition: "Millennium (DE)",
    arch: "i686",
    item: "windows_me_final_oem_en-de-ru-tr_x86",
    file: "de_windows_me_4.90.3000.0_final_oem-(R).iso",
  },

  // Windows 2000
  {
    product: "Windows 2000",
    release: "2000 SP4",
    edition: "Professional (EN)",
    arch: "i686",
    item: "windows_2000_sp4_pro_en-de-ru-tr_x86",
    file: "en_windows_2000_sp4_pro_5.0.2195.6717_MSDN_ZRMPFPP_EN.iso",
  },
  {
    product: "Windows 2000",
    release: "2000 SP4",
    edition: "Professional (DE)",
    arch: "i686",
    item: "windows_2000_sp4_pro_en-de-ru-tr_x86",
    file: "de_windows_2000_sp4_pro_5.0.2195.6717_YRMPOEM_DE.iso",
  },

  // Windows XP
  {
    product: "Windows XP",
    release: "XP SP3",
    edition: "Professional (EN)",
    arch: "i686",
    item: "WinXPProSP3x86",
    file: "en_windows_xp_professional_with_service_pack_3_x86_cd_vl_x14-73974.iso",
  },
  {
    product: "Windows XP",
    release: "XP SP2",
    edition: "Professional (DE)",
    arch: "i686",
    item: "WindowsXPProfessionalSP2German",
    file: "DE_WINDOWS_XP_PROFESSIONAL_WITH_SP2.ISO",
  },
  {
    product: "Windows XP",
    release: "XP RTM",
    edition: "Home (EN)",
    arch: "i686",
    item: "en_winxp_home_x86_build2600",
    file: "en_winxp_home_x86_build2600.iso",
  },

  // Windows Vista
  {
    product: "Windows Vista",
    release: "Vista SP2",
    edition: "Alle Editionen (EN)",
    arch: "i686",
    item: "en_windows_vista_sp2_x86_dvd_342266",
    file: "en_windows_vista_sp2_x86_dvd_342266.iso",
  },
  {
    product: "Windows Vista",
    release: "Vista SP2",
    edition: "All-in-One (DE)",
    arch: "i686",
    item: "WinVistaSP2AIODEU",
    file: "de_windows_vista_sp2_x86_dvd_342286.iso",
  },
  {
    product: "Windows Vista",
    release: "Vista SP2",
    edition: "All-in-One (DE)",
    arch: "x86_64",
    item: "WinVistaSP2AIODEU",
    file: "de_windows_vista_sp2_x64_dvd_342287.iso",
  },
  {
    product: "Windows Vista",
    release: "Vista SP2",
    edition: "Alle Editionen (EN)",
    arch: "x86_64",
    item: "en_windows_vista_sp2_x64_dvd_342267_202007",
    file: "en_windows_vista_sp2_x64_dvd_342267.iso",
  },

  // Windows 7
  {
    product: "Windows 7",
    release: "7 SP1",
    edition: "Ultimate (EN)",
    arch: "i686",
    item: "win7-ult-sp1-english",
    file: "Win7_Ult_SP1_English_x32.iso",
  },
  {
    product: "Windows 7",
    release: "7 SP1",
    edition: "Ultimate (EN)",
    arch: "x86_64",
    item: "win7-ult-sp1-english",
    file: "Win7_Ult_SP1_English_x64.iso",
  },
  {
    product: "Windows 7",
    release: "7 SP1",
    edition: "Ultimate (DE)",
    arch: "i686",
    item: "Windows7UltimateSP1x86German",
    file: "de_windows_7_ultimate_with_sp1_x86_dvd_u_677456.iso",
  },
  {
    product: "Windows 7",
    release: "7 SP1",
    edition: "Ultimate (DE)",
    arch: "x86_64",
    item: "Windows7UltimateSP1x64German",
    file: "de_windows_7_ultimate_with_sp1_x64_dvd_u_677306.iso",
  },
  {
    product: "Windows 7",
    release: "7 SP1",
    edition: "Professional (EN)",
    arch: "x86_64",
    item: "en_windows_7_home_premium_with_sp1_x64_dvd_u_676549_202202",
    file: "en_windows_7_professional_with_sp1_x64_dvd_u_676939.iso",
  },
  {
    product: "Windows 7",
    release: "7 SP1",
    edition: "Professional (EN)",
    arch: "i686",
    item: "en_windows_7_professional_with_sp1_vl_build_x86_dvd_u_677896_202107",
    file: "en_windows_7_professional_with_sp1_vl_build_x86_dvd_u_677896.iso",
  },
  {
    product: "Windows 7",
    release: "7 SP1",
    edition: "Home Premium (EN)",
    arch: "x86_64",
    item: "en_windows_7_home_premium_with_sp1_x64_x86_dvd_u",
    file: "en_windows_7_home_premium_with_sp1_x64_dvd_u_676549.iso",
  },
  {
    product: "Windows 7",
    release: "7 SP1",
    edition: "Home Premium (EN)",
    arch: "i686",
    item: "en_windows_7_home_premium_with_sp1_x64_x86_dvd_u",
    file: "en_windows_7_home_premium_with_sp1_x86_dvd_u_676701.iso",
  },

  // Windows 8
  {
    product: "Windows 8",
    release: "8.0",
    edition: "Pro VL (EN)",
    arch: "x86_64",
    item: "en_windows_8_pro_vl_x64_dvd_917699",
    file: "en_windows_8_pro_vl_x64_dvd_917699.iso",
  },
  {
    product: "Windows 8",
    release: "8.0",
    edition: "Core & Pro (EN)",
    arch: "i686",
    item: "windows-8_202210",
    file: "Windows 8.iso",
  },

  // Windows 8.1
  {
    product: "Windows 8.1",
    release: "8.1 Update",
    edition: "Core & Pro (EN)",
    arch: "i686",
    item: "win-8.1-english-x-64_20211019",
    file: "Win8.1_English_x32.iso",
  },
  {
    product: "Windows 8.1",
    release: "8.1 Update",
    edition: "Core & Pro (EN)",
    arch: "x86_64",
    item: "win-8.1-english-x-64_20211019",
    file: "Win8.1_English_x64.iso",
  },
  {
    product: "Windows 8.1",
    release: "8.1 Update",
    edition: "Enterprise (DE)",
    arch: "i686",
    item: "Win8.1EnterpriseDEU",
    file: "de_windows_8.1_enterprise_with_update_x86_dvd_6050753.iso",
  },
  {
    product: "Windows 8.1",
    release: "8.1 Update",
    edition: "Enterprise (DE)",
    arch: "x86_64",
    item: "Win8.1EnterpriseDEU",
    file: "de_windows_8.1_enterprise_with_update_x64_dvd_6050501.iso",
  },
  {
    product: "Windows 8.1",
    release: "8.1 Update",
    edition: "Pro & Core (DE)",
    arch: "x86_64",
    item: "windows-8.1-pro-and-core-german-x-64",
    file: "Win8.1_German_x64.iso",
  },

  // Windows 10
  {
    product: "Windows 10",
    release: "10 22H2",
    edition: "Consumer (EN)",
    arch: "x86_64",
    item: "en-us_windows_10_consumer_editions_version_22h2_updated_feb_2023_x64_dvd_c29e4bb3",
    file: "en-us_windows_10_consumer_editions_version_22h2_updated_feb_2023_x64_dvd_c29e4bb3.iso",
  },
  {
    product: "Windows 10",
    release: "10 22H2",
    edition: "Home & Pro (DE)",
    arch: "i686",
    item: "windows-10-german-22h2",
    file: "Win10_22H2_German_x32.iso",
  },
  {
    product: "Windows 10",
    release: "10 22H2",
    edition: "Home & Pro (DE)",
    arch: "x86_64",
    item: "windows-10-german-22h2",
    file: "Win10_22H2_German_x64.iso",
  },
  {
    product: "Windows 10",
    release: "10 21H2",
    edition: "Home & Pro (DE)",
    arch: "i686",
    item: "windows-10-german-21h2",
    file: "Win10_21H2_German_x32.iso",
  },
  {
    product: "Windows 10",
    release: "10 21H2",
    edition: "Home & Pro (DE)",
    arch: "x86_64",
    item: "windows-10-german-21h2",
    file: "Win10_21H2_German_x64.iso",
  },

  // Windows 10 Enterprise LTSC – der lang gepflegte Kanal statt halbjährlicher Releases.
  {
    product: "Windows 10 Enterprise LTSC",
    release: "LTSC 2019",
    edition: "Enterprise LTSC (EN)",
    arch: "x86_64",
    item: "en-us_windows_10_enterprise_ltsc_2021_x64_dvd_d289cf96_202212",
    file: "Windows 10 LTSC/SW_DVD5_WIN_ENT_LTSC_2019_64-bit_English_MLF_X21-96425.ISO",
  },
  {
    product: "Windows 10 Enterprise LTSC",
    release: "LTSC 2021",
    edition: "Enterprise LTSC (EN)",
    arch: "x86_64",
    item: "en-us_windows_10_enterprise_ltsc_2021_x64_dvd_d289cf96_202212",
    file: "Windows 10 LTSC/en-us_windows_10_enterprise_ltsc_2021_x64_dvd_d289cf96.iso",
  },
  {
    product: "Windows 10 Enterprise LTSC",
    release: "LTSC 2021",
    edition: "Enterprise LTSC (EN)",
    arch: "i686",
    item: "en-us_windows_10_enterprise_ltsc_2021_x86_dvd_9f4aa95f_202112",
    file: "en-us_windows_10_enterprise_ltsc_2021_x86_dvd_9f4aa95f.iso",
  },
  {
    product: "Windows 10 Enterprise LTSC",
    release: "LTSC 2021",
    edition: "Enterprise LTSC (DE)",
    arch: "x86_64",
    item: "de-de_windows_10_enterprise_ltsc_2021_x64_dvd_71796d33",
    file: "de-de_windows_10_enterprise_ltsc_2021_x64_dvd_71796d33.iso",
  },
  {
    product: "Windows 10 Enterprise LTSC",
    release: "LTSC 2021",
    edition: "Enterprise LTSC (DE)",
    arch: "i686",
    item: "de-de_windows_10_enterprise_ltsc_2021_x86_dvd_6317aaff",
    file: "de-de_windows_10_enterprise_ltsc_2021_x86_dvd_6317aaff.iso",
  },

  // Windows Server 2008 R2 – 2012 R2 und neuer kommen offiziell über das
  // Evaluation Center (siehe windows.ts), älteres nur noch aus dem Archiv.
  {
    product: "Windows Server 2008 R2",
    release: "2008 R2 SP1",
    edition: "Server (EN)",
    arch: "x86_64",
    item: "en_windows_server_2008_r2_with_sp1_x64_dvd_617601_202006",
    file: "en_windows_server_2008_r2_with_sp1_x64_dvd_617601.iso",
  },

  // Windows 11 (Consumer). Microsoft selbst liefert nur die Enterprise-Evaluierung.
  {
    product: "Windows 11",
    release: "11 25H2",
    edition: "Consumer (DE)",
    arch: "x86_64",
    item: "Win11v25H2DEUx64",
    file: "Win11_25H2_German_x64.iso",
  },
  {
    product: "Windows 11",
    release: "11 24H2",
    edition: "Consumer (EN)",
    arch: "x86_64",
    item: "windows-11-24h2-iso_202501",
    file: "Win11_24H2_English_x64.iso",
  },
  {
    product: "Windows 11",
    release: "11 23H2",
    edition: "Consumer (EN)",
    arch: "x86_64",
    item: "en-us_windows_11_consumer_editions_version_23h2_updated_feb_2024_x64_dvd_9665512b",
    file: "en-us_windows_11_consumer_editions_version_23h2_updated_feb_2024_x64_dvd_9665512b.iso",
  },

  // Windows 11 Enterprise LTSC 2024 – archiviert, weil Microsoft hier nur die
  // Evaluierung über das Evaluation Center anbietet.
  {
    product: "Windows 11 Enterprise",
    release: "24H2 LTSC",
    edition: "Enterprise LTSC (EN)",
    arch: "x86_64",
    item: "en-us_windows_10_enterprise_ltsc_2021_x64_dvd_d289cf96_202212",
    file: "X23-81951_26100.1742.240906-0331.ge_release_svc_refresh_CLIENT_ENTERPRISES_OEM_x64FRE_en-us.iso",
  },
  {
    product: "Windows 11 Enterprise",
    release: "24H2 LTSC",
    edition: "Enterprise LTSC (DE)",
    arch: "x86_64",
    item: "de-de_windows_11_enterprise_ltsc_2024_x64_dvd_4f136f69",
    file: "de-de_windows_11_enterprise_ltsc_2024_x64_dvd_4f136f69.iso",
  },
];

interface ArchiveFile {
  name: string;
  size?: string;
  sha1?: string;
  sha256?: string;
}

interface ArchiveMetadata {
  is_dark?: boolean;
  metadata?: Record<string, unknown>;
  files?: ArchiveFile[];
}

async function loadItem(
  id: string,
  cache: Map<string, Map<string, ArchiveFile> | null>,
): Promise<Map<string, ArchiveFile> | null> {
  if (cache.has(id)) return cache.get(id) ?? null;

  try {
    const data = await fetchJson<ArchiveMetadata>(`https://archive.org/metadata/${id}`, 25000);
    const restricted =
      data.is_dark === true || String(data.metadata?.["access-restricted-item"] ?? "") === "true";
    if (restricted) {
      cache.set(id, null);
      return null;
    }
    const map = new Map<string, ArchiveFile>();
    for (const file of data.files ?? []) map.set(file.name, file);
    cache.set(id, map);
    return map;
  } catch {
    cache.set(id, null);
    return null;
  }
}

function archiveUrl(item: string, file: string): string {
  // Einträge können in Unterordner liegen ("Windows 10 LTSC/…"): jede
  // Pfadkomponente einzeln kodieren, sonst geht der Schrägstrich verloren.
  const encodedPath = file.split("/").map(encodeURIComponent).join("/");
  return `https://archive.org/download/${item}/${encodedPath}`;
}

/** Sucht eine Datei im Item – exakt, sonst über den Basisnamen. */
function findFile(map: Map<string, ArchiveFile>, name: string): ArchiveFile | undefined {
  const exact = map.get(name);
  if (exact) return exact;
  // Items werden manchmal umstrukturiert (Ordner verschoben): dann reicht der
  // Basisname des Dateinamens.
  const base = name.split("/").pop()!.toLowerCase();
  for (const [key, value] of map) {
    if (key.split("/").pop()!.toLowerCase() === base) return value;
  }
  return undefined;
}

export const windowsLegacyProvider: Provider = {
  id: "windows-legacy",
  name: "Internet Archive",
  category: "windows",
  homepage: "https://archive.org/details/software",
  description:
    "Windows 95 bis 11, Server 2008 R2 und LTSC als Archivkopien – Microsoft bietet diese Images nicht mehr an.",
  // Ein einzelner Ausfall bei archive.org soll den Katalog nicht leeren.
  prune: false,
  async list() {
    const cache = new Map<string, Map<string, ArchiveFile> | null>();
    const items = [...new Set(ITEMS.map((entry) => entry.item))];

    // Parallel laden – mit immer mehr Archiven darf der Lauf nicht dauern.
    await mapLimit(items, 5, (id) => loadItem(id, cache));

    const files: IsoFile[] = [];
    let failures = 0;

    for (const entry of ITEMS) {
      const filesOfItem = await loadItem(entry.item, cache);
      const meta = filesOfItem ? findFile(filesOfItem, entry.file) : undefined;

      if (!filesOfItem || !meta) {
        failures++;
        continue;
      }

      files.push({
        sourceId: "windows-legacy",
        sourceName: "Internet Archive",
        category: "windows",
        product: entry.product,
        release: entry.release,
        edition: entry.edition,
        arch: entry.arch,
        fileName: entry.file,
        url: archiveUrl(entry.item, entry.file),
        sha256: meta.sha256 ?? null,
        sha1: meta.sha1 ?? null,
        size: meta.size ? Number(meta.size) : null,
        releasedAt: null,
        homepage: `https://archive.org/details/${entry.item}`,
        notes: "Archivkopie über Internet Archive – nicht von Microsoft bereitgestellt",
      });
    }

    if (files.length === 0) {
      throw new Error("Internet Archive nicht erreichbar oder Dateien verschwunden");
    }
    if (failures > 0) {
      console.warn(`[windows-legacy] ${failures} Einträge nicht verfügbar`);
    }

    return files;
  },
};
