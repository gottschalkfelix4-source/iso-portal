import Link from "next/link";
import { authEnabled, requireSession } from "@/lib/auth";
import { stats } from "@/lib/db";
import { Nav } from "@/components/nav";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  const numbers = stats();

  return (
    <>
      <header className="site-header">
        <div className="inner">
          <Link href="/" className="brand">
            <span className="brand-mark">◈</span>
            <span>
              ISO Portal
              <small>System Images</small>
            </span>
          </Link>
          <Nav showLogout={authEnabled()} />
        </div>
      </header>

      <div className="shell">
        {children}

        <footer className="site-footer">
          <span>◈ ISO Portal</span>
          <span>{numbers.files} Dateien aus {numbers.sources} offiziellen Quellen</span>
          <span style={{ marginLeft: "auto" }}>
            Keine Weiterverteilung – alle Downloads stammen direkt vom Hersteller.
          </span>
        </footer>
      </div>
    </>
  );
}
