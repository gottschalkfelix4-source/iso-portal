import Link from "next/link";
import { isAuthorized } from "@/lib/auth";
import { stats } from "@/lib/db";
import { Nav } from "@/components/nav";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const signedIn = await isAuthorized();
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
          <Nav signedIn={signedIn} />
        </div>
      </header>

      <div className="shell">
        {children}

        <footer className="site-footer">
          <span>◈ ISO Portal</span>
          <span>{numbers.files} Dateien aus {numbers.sources} Quellen</span>
          <span style={{ marginLeft: "auto" }}>
            Standardmäßig wird nur verlinkt – alle Downloads stammen direkt vom Anbieter.
          </span>
        </footer>
      </div>
    </>
  );
}
