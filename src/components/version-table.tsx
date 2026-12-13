"use client";

import { useMemo, useState } from "react";
import { archLabel, compareVersions, formatDate, humanSize } from "@/lib/util";
import { CacheButton } from "@/components/cache-button";
import { DownloadIcon } from "@/components/product-card";

export interface VersionFile {
  id: string;
  release: string;
  edition: string;
  arch: string;
  fileName: string;
  size: number | null;
  releasedAt: string | null;
  sha256: string | null;
  sha1: string | null;
  notes: string | null;
  isLatest: boolean;
  cacheState: string;
}

const ALL = "all";

type SortKey = "release" | "edition" | "arch" | "size" | "releasedAt";

/** Vergleich für die Sortierung einer Spalte. */
function compareFile(a: VersionFile, b: VersionFile, key: SortKey): number {
  switch (key) {
    case "release":
      return compareVersions(a.release, b.release);
    case "edition":
      return a.edition.localeCompare(b.edition);
    case "arch":
      return a.arch.localeCompare(b.arch);
    case "size":
      return (a.size ?? 0) - (b.size ?? 0);
    case "releasedAt":
      return (a.releasedAt ?? "").localeCompare(b.releasedAt ?? "");
  }
}

/** Sprache aus der Edition auslesen, z. B. "Professional (DE)" → "DE". */
function languageOf(edition: string): string {
  return edition.match(/\((DE|EN)\)/)?.[1] ?? "";
}

export function VersionTable({
  files,
  totalSize,
  canManage,
}: {
  files: VersionFile[];
  totalSize: number;
  canManage: boolean;
}) {
  const [release, setRelease] = useState(ALL);
  const [edition, setEdition] = useState(ALL);
  const [arch, setArch] = useState(ALL);
  const [lang, setLang] = useState(ALL);
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const options = useMemo(
    () => ({
      releases: [...new Set(files.map((file) => file.release))],
      editions: [...new Set(files.map((file) => file.edition))],
      arches: [...new Set(files.map((file) => file.arch))],
      langs: [...new Set(files.map((file) => languageOf(file.edition)).filter(Boolean))],
    }),
    [files],
  );

  const visible = files.filter((file) => {
    if (release !== ALL && file.release !== release) return false;
    if (edition !== ALL && file.edition !== edition) return false;
    if (arch !== ALL && file.arch !== arch) return false;
    if (lang !== ALL && languageOf(file.edition) !== lang) return false;
    if (query) {
      const needle = query.toLowerCase();
      const haystack = `${file.edition} ${file.fileName} ${file.release} ${file.notes ?? ""}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir(key === "edition" || key === "arch" ? "asc" : "desc");
    }
  }

  const sorted = useMemo(() => {
    if (!sortKey) return visible;
    const factor = sortDir === "asc" ? 1 : -1;
    return [...visible].sort((a, b) => compareFile(a, b, sortKey) * factor);
  }, [visible, sortKey, sortDir]);

  function reset() {
    setRelease(ALL);
    setEdition(ALL);
    setArch(ALL);
    setLang(ALL);
    setQuery("");
  }

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Alle Versionen</h2>
        <span className="spacer" />
        <span className="dim" style={{ fontSize: 12 }}>
          {humanSize(totalSize)} gesamt
        </span>
      </div>

      <div className="filter-bar">
        <select value={release} onChange={(event) => setRelease(event.target.value)} aria-label="Version wählen">
          <option value={ALL}>Alle Versionen</option>
          {options.releases.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>

        <select value={edition} onChange={(event) => setEdition(event.target.value)} aria-label="Edition wählen">
          <option value={ALL}>Alle Editionen</option>
          {options.editions.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>

        <select value={arch} onChange={(event) => setArch(event.target.value)} aria-label="Architektur wählen">
          <option value={ALL}>Alle Architekturen</option>
          {options.arches.map((value) => (
            <option key={value} value={value}>
              {archLabel(value)}
            </option>
          ))}
        </select>

        {options.langs.length > 1 && (
          <select value={lang} onChange={(event) => setLang(event.target.value)} aria-label="Sprache wählen">
            <option value={ALL}>Alle Sprachen</option>
            {options.langs.map((value) => (
              <option key={value} value={value}>
                {value === "DE" ? "Deutsch" : "English"}
              </option>
            ))}
          </select>
        )}

        <input
          type="search"
          placeholder="Datei oder Edition suchen …"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Dateien durchsuchen"
          style={{ flex: "1 1 160px", minWidth: 130 }}
        />

        <span className="filter-count">
          {visible.length} von {files.length}
        </span>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table className="data">
          <thead>
            <tr>
              <th>
                <button type="button" className="th-sort" onClick={() => toggleSort("release")} title="Nach Version sortieren">
                  Version{sortKey === "release" && (sortDir === "asc" ? " ▲" : " ▼")}
                </button>
              </th>
              <th>
                <button type="button" className="th-sort" onClick={() => toggleSort("edition")} title="Nach Edition sortieren">
                  Edition{sortKey === "edition" && (sortDir === "asc" ? " ▲" : " ▼")}
                </button>
              </th>
              <th>
                <button type="button" className="th-sort" onClick={() => toggleSort("arch")} title="Nach Architektur sortieren">
                  Arch{sortKey === "arch" && (sortDir === "asc" ? " ▲" : " ▼")}
                </button>
              </th>
              <th className="hide-sm">
                <button type="button" className="th-sort" onClick={() => toggleSort("size")} title="Nach Größe sortieren">
                  Größe{sortKey === "size" && (sortDir === "asc" ? " ▲" : " ▼")}
                </button>
              </th>
              <th className="hide-sm">
                <button type="button" className="th-sort" onClick={() => toggleSort("releasedAt")} title="Nach Datum sortieren">
                  Datum{sortKey === "releasedAt" && (sortDir === "asc" ? " ▲" : " ▼")}
                </button>
              </th>
              <th className="hide-sm">Prüfsumme</th>
              <th style={{ textAlign: "right" }}>Aktionen</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((file) => (
              <tr key={file.id}>
                <td>
                  <span className="mono">{file.release}</span>{" "}
                  {file.isLatest && <span className="badge badge-latest">latest</span>}
                </td>
                <td>
                  {file.edition}
                  {file.notes && (
                    <span className="dim" style={{ display: "block", fontSize: 11 }} title={file.notes}>
                      {file.notes}
                    </span>
                  )}
                </td>
                <td>
                  <span className="arch">{archLabel(file.arch)}</span>
                </td>
                <td className="hide-sm mono dim">{humanSize(file.size)}</td>
                <td className="hide-sm dim">{formatDate(file.releasedAt)}</td>
                <td className="hide-sm">
                  {file.sha256 ? (
                    <span className="hash" title={`SHA-256: ${file.sha256}`}>
                      SHA-256 {file.sha256.slice(0, 10)}…
                    </span>
                  ) : file.sha1 ? (
                    <span className="hash" title={`SHA-1: ${file.sha1}`}>
                      SHA-1 {file.sha1.slice(0, 10)}…
                    </span>
                  ) : (
                    <span className="dim">nicht veröffentlicht</span>
                  )}
                </td>
                <td>
                  <div className="row-actions">
                    {canManage && <CacheButton fileId={file.id} state={file.cacheState} />}
                    <a className="btn btn-sm btn-primary" href={`/api/download/${file.id}`}>
                      <DownloadIcon />
                      Download
                    </a>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {visible.length === 0 && (
        <div className="empty">
          Keine Treffer für die gewählten Filter.{" "}
          <button type="button" className="btn btn-sm btn-ghost" onClick={reset}>
            Filter zurücksetzen
          </button>
        </div>
      )}
    </div>
  );
}