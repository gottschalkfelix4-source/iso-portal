"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

const links = [
  { href: "/", label: "Katalog" },
  { href: "/admin", label: "Quellen & Jobs" },
];

export function Nav({ showLogout }: { showLogout: boolean }) {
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
      {links.map((link) => {
        const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
        return (
          <Link key={link.href} href={link.href} className={active ? "active" : undefined}>
            {link.label}
          </Link>
        );
      })}
      <Link href="/admin" className="btn btn-sm btn-ghost hide-sm" style={{ marginLeft: 4 }}>
        <span className="live-dot" />
        Automatik
      </Link>
      {showLogout && (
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
