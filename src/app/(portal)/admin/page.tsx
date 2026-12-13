import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { cacheDir, dataDir, getSetting, listFiles, listJobs, stats } from "@/lib/db";
import { isRefreshing, registerSources, sourceSummary } from "@/lib/refresh";
import { AdminConsole } from "@/components/admin-console";
import { CacheButton } from "@/components/cache-button";
import { humanSize } from "@/lib/util";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireSession();
  registerSources();

  const cached = listFiles({}).filter((file) => file.cache_state === "ready");
  const numbers = stats();

  return (
    <>
      <div className="page-head">
        <div>
          <div className="crumbs">Verwaltung / Automatik</div>
          <h1>Quellen &amp; Jobs</h1>
          <p className="sub">
            {numbers.files} Dateien · {numbers.products} Systeme · {humanSize(numbers.totalSize)} im
            Katalog · {cached.length} Dateien im Server-Cache
          </p>
        </div>
        <Link href="/" className="btn btn-ghost btn-sm">
          ← Zum Katalog
        </Link>
      </div>

      <AdminConsole
        sources={sourceSummary()}
        jobs={listJobs(15).map((job) => ({ ...job }))}
        refreshing={isRefreshing()}
        settings={{
          autoRefresh: getSetting("auto_refresh") !== "0",
          intervalHours: Number(getSetting("refresh_hours") || 24) || 24,
          cacheDir: cacheDir(),
          dataDir: dataDir(),
        }}
      />

      {cached.length > 0 && (
        <div className="section">
          <div className="panel">
            <div className="panel-head">
              <h2>Server-Cache</h2>
              <span className="spacer" />
              <span className="dim" style={{ fontSize: 12 }}>
                {humanSize(cached.reduce((sum, file) => sum + file.cache_bytes, 0))}
              </span>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="data">
                <thead>
                  <tr>
                    <th>Datei</th>
                    <th className="hide-sm">Größe</th>
                    <th className="hide-sm">Prüfsumme</th>
                    <th style={{ textAlign: "right" }}>Aktion</th>
                  </tr>
                </thead>
                <tbody>
                  {cached.map((file) => (
                    <tr key={file.id}>
                      <td className="mono" style={{ wordBreak: "break-all" }}>
                        {file.file_name}
                      </td>
                      <td className="hide-sm dim">{humanSize(file.cache_bytes)}</td>
                      <td className="hide-sm">
                        <span className="status ok">verifiziert</span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <CacheButton fileId={file.id} state={file.cache_state} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
