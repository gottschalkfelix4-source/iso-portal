import Link from "next/link";
import { isAuthorized } from "@/lib/auth";
import { stats } from "@/lib/db";
import { formatDateTime } from "@/lib/util";
import { Nav } from "@/components/nav";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const signedIn = await isAuthorized();
  const numbers = stats();

  const hits = String(numbers.downloads).padStart(6, "0");

  return (
    <>
      <header className="site-header">
        <div className="inner">
          <Link href="/" className="brand">
            <span className="brand-mark">◈</span>
            <span>
              ISO Portal
              <small>System Images · seit 2005</small>
            </span>
          </Link>
          <span className="beta blink-slow" aria-hidden="true">
            BETA!
          </span>
          <Nav signedIn={signedIn} />
          <span className="win-controls" aria-hidden="true">
            <i>_</i>
            <i>□</i>
            <i>×</i>
          </span>
        </div>
      </header>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          <b className="blink">NEU:</b> {numbers.files} Images aus {numbers.sources} Quellen · {numbers.products}{" "}
          Systeme · Letzte Prüfung:{" "}
          {numbers.lastRefresh ? formatDateTime(numbers.lastRefresh) : "noch nicht gelaufen"} ·
          Katalog und Downloads sind ohne Anmeldung nutzbar · Windows 95 bis 11, Server 2008 R2 bis
          2025, Linux und BSD · Prüfsummen bei jedem Image
        </div>
      </div>

      <div className="shell">
        {children}

        <footer className="site-footer">
          <span>
            © 2005–2026 ISO Portal · {numbers.files} Dateien aus {numbers.sources} Quellen
          </span>
          <span className="footer-badges" aria-hidden="true">
            <span className="badge88">HTML 4.01</span>
            <span className="badge88 gray">CSS 2.1</span>
            <span className="badge88 gray">1024×768</span>
          </span>
          <span className="hits">
            Hits:
            <span className="odometer" title={`${numbers.downloads} Downloads bisher`}>
              {hits.split("").map((digit, index) => (
                <span key={index}>{digit}</span>
              ))}
            </span>
          </span>
          <span style={{ marginLeft: "auto" }}>
            Standardmäßig wird nur verlinkt – alle Downloads stammen direkt vom Anbieter.
          </span>
          <span className="construction" aria-hidden="true" />
          <span className="footer-note">
            <span>
              Serverzeit: {formatDateTime(new Date().toISOString())} (MEZ) · Seite gebaut in 3
              Sekunden mit Next.js und Verdana
            </span>
            <span>
              <span className="blink" aria-hidden="true">
                🚧
              </span>{" "}
              Gaestebuch und Bildergalerie sind in Arbeit – bitte Geduld!
            </span>
            <span style={{ marginLeft: "auto" }}>
              Beste Anzeige mit 1024×768 und Internet Explorer 6
            </span>
          </span>
        </footer>
      </div>
    </>
  );
}