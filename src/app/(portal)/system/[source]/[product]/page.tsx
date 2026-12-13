import Link from "next/link";
import { notFound } from "next/navigation";
import { canManage } from "@/lib/auth";
import { listFiles, groupProducts } from "@/lib/db";
import { archLabel, categoryLabel, formatDate, slug, compareVersions } from "@/lib/util";
import { VersionTable } from "@/components/version-table";
import { CacheBulkButton } from "@/components/cache-bulk-button";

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
  const manage = await canManage();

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
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span className="badge badge-version">
            {group.latestRelease}
          </span>
          {manage && (
            <CacheBulkButton
              sourceId={group.sourceId}
              product={group.product}
              label="💾 Alle Versionen cachen"
              title={`Alle ${files.length} Dateien dieses Systems nacheinander cachen`}
            />
          )}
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
              für Versionen, die Microsoft nicht (mehr) zum Download anbietet. Vor der Nutzung bitte
              die Prüfsumme vergleichen und die Lizenzbedingungen beachten.
            </span>
          </div>
        )}
        <VersionTable
          files={sorted.map((file) => ({
            id: file.id,
            release: file.release,
            edition: file.edition,
            arch: file.arch,
            fileName: file.file_name,
            size: file.size,
            releasedAt: file.released_at,
            sha256: file.sha256,
            sha1: file.sha1,
            notes: file.notes,
            isLatest: file.is_latest === 1 && file.release === group.latestRelease,
            cacheState: file.cache_state,
          }))}
          totalSize={group.totalSize}
          canManage={manage}
        />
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
