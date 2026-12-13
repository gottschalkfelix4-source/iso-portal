import Link from "next/link";
import { canManage } from "@/lib/auth";
import { groupProducts, listFiles, stats } from "@/lib/db";
import type { Category } from "@/lib/types";
import { formatDate, formatDateTime, humanSize, slug } from "@/lib/util";
import { ProductCard } from "@/components/product-card";
import { CacheBulkButton } from "@/components/cache-bulk-button";

export const dynamic = "force-dynamic";

const CATS: { id: Category | "all"; label: string }[] = [
  { id: "all", label: "Alle" },
  { id: "windows", label: "Windows" },
  { id: "linux", label: "Linux" },
  { id: "bsd", label: "BSD" },
];

type SearchParams = Promise<{ cat?: string; q?: string }>;

export default async function CatalogPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const cat = (CATS.find((entry) => entry.id === params.cat)?.id ?? "all") as Category | "all";
  const query = (params.q ?? "").trim();

  const allFiles = listFiles({});
  const groupsAll = groupProducts(allFiles);
  const counts = new Map<string, number>();
  for (const group of groupsAll) {
    counts.set(group.category, (counts.get(group.category) ?? 0) + 1);
  }

  const visible = groupProducts(listFiles({ category: cat, query: query || undefined }));
  const numbers = stats();
  const manage = await canManage();

  // Neuigkeiten: die zuletzt erschienenen Images, absteigend nach Datum.
  const newest = [...allFiles]
    .filter((file) => file.released_at)
    .sort((a, b) => (b.released_at ?? "").localeCompare(a.released_at ?? ""))
    .slice(0, 5);

  // Ein zufälliges System für den Webring-Style-Link.
  const surprise = groupsAll.length
    ? groupsAll[Math.floor(Math.random() * groupsAll.length)]
    : null;

  return (
    <>
      <section className="hero">
        <div className="eyebrow">Images · automatisch gepflegt</div>
        <h1>
          Jedes System.
          <br />
          <span>Direkt vom Hersteller.</span>
        </h1>
        <p>
          Der Katalog prüft die Download-Server von Microsoft, Ubuntu, Debian, Fedora und weiteren
          Projekten und zeigt immer die aktuelle Version – mit Prüfsumme, Datum und optionalem
          Server-Cache. Was Microsoft nicht mehr anbietet (etwa Windows 95 bis 8.1 oder LTSC),
          kommt als Archivkopie aus dem Internet Archive.
        </p>

        <div className="hero-actions">
          {manage && (
            <>
              <Link href="/admin" className="btn btn-primary">
                Quellen aktualisieren
              </Link>
              <Link href="/admin#jobs" className="btn btn-ghost">
                Job-Protokoll
              </Link>
              <CacheBulkButton
                label="📦 Alles cachen"
                className="btn"
                title="Alle Dateien nacheinander auf den Server laden (Fortschritt im Admin-Bereich)"
              />
            </>
          )}
          {surprise && (
            <Link href={`/system/${surprise.sourceId}/${slug(surprise.product)}`} className="btn btn-ghost" title="Ein System aus dem Zufallsgenerator">
              🎲 Zufälliges System
            </Link>
          )}
          <span className="status ok" style={{ marginLeft: 6 }}>
            {numbers.lastRefresh
              ? `Letzte Prüfung ${formatDateTime(numbers.lastRefresh)}`
              : "Noch keine Prüfung gelaufen"}
          </span>
        </div>

        <div className="stat-strip">
          <div className="stat">
            <b>{numbers.products}</b>
            <span>Systeme</span>
          </div>
          <div className="stat">
            <b>{numbers.files}</b>
            <span>Images</span>
          </div>
          <div className="stat">
            <b>{humanSize(numbers.totalSize)}</b>
            <span>Gesamtvolumen</span>
          </div>
          <div className="stat">
            <b>{numbers.sources}</b>
            <span>Quellen</span>
          </div>
          <div className="stat">
            <b>{numbers.cached}</b>
            <span>Im Cache</span>
          </div>
        </div>
      </section>

      <form className="toolbar" action="/" method="get">
        <div className="tabs">
          {CATS.map((entry) => {
            const count = entry.id === "all" ? groupsAll.length : counts.get(entry.id) ?? 0;
            const active = entry.id === cat;
            return (
              <Link
                key={entry.id}
                href={{ pathname: "/", query: { ...(query ? { q: query } : {}), ...(entry.id !== "all" ? { cat: entry.id } : {}) } }}
                className={active ? "tab active" : "tab"}
              >
                {entry.label}
                <span className="count">{count}</span>
              </Link>
            );
          })}
        </div>

        <label className="search">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            name="q"
            placeholder="System, Version oder Datei suchen …"
            defaultValue={query}
            aria-label="Katalog durchsuchen"
          />
          {cat !== "all" && <input type="hidden" name="cat" value={cat} />}
        </label>
        <button type="submit" className="btn btn-sm">
          Suchen
        </button>
      </form>

      {newest.length > 0 && (
        <div className="news-box">
          <div className="news-head">
            <span className="blink" aria-hidden="true">
              ★
            </span>
            Neu im Katalog
          </div>
          <ul>
            {newest.map((file) => (
              <li key={file.id}>
                <a href={`/system/${file.source_id}/${slug(file.product)}`}>{file.file_name}</a>{" "}
                <span className="dim">({formatDate(file.released_at)})</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {groupsAll.length === 0 && (
        <div className="empty">
          <p style={{ marginTop: 0 }}>Der Katalog ist noch leer.</p>
          <p className="dim" style={{ fontSize: 13 }}>
            Öffne <Link href="/admin" style={{ color: "var(--accent)" }}>Quellen &amp; Jobs</Link> und
            starte die erste Aktualisierung – danach füllt sich der Katalog automatisch.
          </p>
        </div>
      )}

      {groupsAll.length > 0 && visible.length === 0 && (
        <div className="empty">Keine Treffer für „{query}“.</div>
      )}

      <div className="grid">
        {visible.map((group) => (
          <ProductCard key={group.key} group={group} manage={manage} />
        ))}
      </div>
    </>
  );
}
