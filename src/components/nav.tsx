"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

export function Nav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <nav className="nav">
      <Link href="/" className={pathname === "/" ? "active" : undefined}>
        Katalog
      </Link>
      <Link href="/admin" className={pathname.startsWith("/admin") ? "active" : undefined}>
        Quellen &amp; Jobs
      </Link>
      <Link href="/admin" className="btn btn-sm btn-ghost hide-sm" style={{ marginLeft: 4 }}>
        <span className="live-dot" />
        Automatik
      </Link>
      {signedIn && (
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={logout}
          disabled={busy}
          title="Sitzung beenden"
        >
          {busy ? "…" : "Abmelden"}
        </button>
      )}
    </nav>
  );
}