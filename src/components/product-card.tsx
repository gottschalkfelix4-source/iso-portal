import Link from "next/link";
import type { ProductGroup } from "@/lib/types";
import { archLabel, categoryLabel, formatDate, humanSize, slug } from "@/lib/util";
import { CacheBulkButton } from "@/components/cache-bulk-button";

export function DownloadIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );
}

export function ProductCard({ group, manage }: { group: ProductGroup; manage?: boolean }) {
  const latest = group.files.filter((file) => file.is_latest === 1);
  const sorted = [...latest].sort((a, b) => {
    const archScore = (arch: string) => (arch === "x86_64" ? 0 : arch === "aarch64" ? 1 : 2);
    return archScore(a.arch) - archScore(b.arch) || a.edition.localeCompare(b.edition);
  });
  const primary = sorted[0] ?? group.files[0];
  const shown = sorted.slice(0, 3);
  const href = `/system/${group.sourceId}/${slug(group.product)}`;
  const totalDownloads = group.files.reduce((sum, file) => sum + file.downloads, 0);

  return (
    <article className="card" data-cat={group.category}>
      <div className="card-head">
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 className="card-title">{group.product}</h3>
          <div className="card-source">
            {categoryLabel(group.category).toUpperCase()} · {group.sourceName}
          </div>
        </div>
      </div>

      <div className="card-version">
        <strong>{group.latestRelease}</strong>
        <span className="badge badge-latest">LATEST</span>
        <span className="badge">
          {group.editions.length} {group.editions.length === 1 ? "Edition" : "Editionen"}
        </span>
      </div>

      <div className="file-list">
        {shown.map((file) => (
          <a key={file.id} className="file-row" href={`/api/download/${file.id}`}>
            <span className="name">{file.edition}</span>
            <span className="arch">{archLabel(file.arch)}</span>
            <span className="size">{humanSize(file.size)}</span>
            <span style={{ color: "var(--accent)", display: "inline-flex" }}>
              <DownloadIcon />
            </span>
          </a>
        ))}
        {shown.length === 0 && (
          <div className="file-row">
            <span className="name muted">Noch keine Dateien erfasst</span>
          </div>
        )}
      </div>

      <div className="card-foot">
        <span className="card-meta">
          <span>{formatDate(group.newest)}</span>
          {totalDownloads > 0 && <span>{totalDownloads} Downloads</span>}
        </span>
        <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
          {manage && (
            <CacheBulkButton
              sourceId={group.sourceId}
              product={group.product}
              label="💾 System cachen"
              title={`Alle ${group.files.length} Dateien dieses Systems nacheinander cachen`}
            />
          )}
          {primary && (
            <a className="dl-link" href={`/api/download/${primary.id}`} title="Direktdownload starten">
              Holen
            </a>
          )}
          <Link className="dl-link" href={href}>
            Details →
          </Link>
        </span>
      </div>
    </article>
  );
}
