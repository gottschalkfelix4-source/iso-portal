import Link from "next/link";
import { notFound } from "next/navigation";
import { listFiles, groupProducts } from "@/lib/db";
import { archLabel, categoryLabel, formatDate, humanSize, slug, compareVersions } from "@/lib/util";
import { CacheButton } from "@/components/cache-button";
import { DownloadIcon } from "@/components/product-card";

export const dynamic = "force-dynamic";

export default async function SystemPage({
  params,
}: {
  params: Promise<{ source: string; product: string }>;
}) {
  const { source, product } = await params;
  const files = listFiles({}).filter(
    (file) => file.source_id === source && slug(file.product) === product,
  );
  if (files.length === 0) notFound();

  const group = groupProducts(files)[0];
  const sorted = [...files].sort(
    (a, b) =>
      compareVersions(b.release, a.release) ||
      a.edition.localeCompare(b.edition) ||
      a.arch.localeCompare(b.arch),
  );
  const releases = [...new Set(sorted.map((file) => file.release))];

  return (
    <>
      <div className="page-head">
        <div>
          <div className="crumbs">
            <Link href="/">Katalog</Link> / {categoryLabel(group.category)} / {group.product}
          </div>
          <h1>{group.product}</h1>
          <p className="sub">
            {group.sourceName} · {releases.length} Release{releases.length === 1 ? "" : "s"} ·{" "}
            {files.length} Datei{files.length === 1 ? "" : "en"}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <span className="badge badge-version" style={{ fontSize: 14, padding: "6px 10px" }}>
            {group.latestRelease}
          </span>
          {group.files[0]?.homepage && (
            <a className="btn btn-sm" href={group.files[0].homepage} target="_blank" rel="noreferrer">
              {group.sourceId === "windows-legacy" ? "Archivseite ↗" : "Herstellerseite ↗"}
            </a>
          )}
        </div>
      </div>

      <div className="section">
        {group.sourceId === "windows-legacy" && (
          <div className="notice">
            <span>
              Diese Images stammen aus dem <strong>Internet Archive</strong>, nicht von Microsoft –
              Microsoft stellt Windows 95 bis 8.1 nicht mehr zum Download bereit. Vor der Nutzung
              bitte die Prüfsumme vergleichen und die Lizenzbedingungen beachten.
            </span>
          </div>
        )}
        <div className="panel">
          <div className="panel-head">
            <h2>Alle Versionen</h2>
            <span className="spacer" />
            <span className="dim" style={{ fontSize: 12 }}>
              {humanSize(group.totalSize)} gesamt
            </span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="data">
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Edition</th>
                  <th>Arch</th>
                  <th className="hide-sm">Größe</th>
                  <th className="hide-sm">Datum</th>
                  <th className="hide-sm">Prüfsumme</th>
                  <th style={{ textAlign: "right" }}>Aktionen</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((file) => (
                  <tr key={file.id}>
                    <td>
                      <span className="mono">{file.release}</span>{" "}
                      {file.is_latest === 1 && file.release === group.latestRelease && (
                        <span className="badge badge-latest">latest</span>
                      )}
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
                    <td className="hide-sm dim">{formatDate(file.released_at)}</td>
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
                        <CacheButton fileId={file.id} state={file.cache_state} />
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
        </div>
      </div>

      <div className="section two-col">
        <div className="panel">
          <div className="panel-head">
            <h2>Dateien</h2>
          </div>
          <dl className="kv">
            {[...new Set(sorted.map((file) => file.file_name))].slice(0, 8).map((name) => (
              <div key={name} style={{ display: "contents" }}>
                <dt>Datei</dt>
                <dd style={{ wordBreak: "break-all" }}>{name}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="panel">
          <div className="panel-head">
            <h2>Bezugsquellen</h2>
          </div>
          <dl className="kv">
            <dt>Anbieter</dt>
            <dd>{group.sourceName}</dd>
            <dt>Kategorie</dt>
            <dd>{categoryLabel(group.category)}</dd>
            <dt>Editionen</dt>
            <dd>{group.editions.join(", ")}</dd>
            <dt>Architekturen</dt>
            <dd>{group.arches.map(archLabel).join(", ")}</dd>
            <dt>Letzte Änderung</dt>
            <dd>{formatDate(group.newest)}</dd>
          </dl>
        </div>
      </div>
    </>
  );
}
