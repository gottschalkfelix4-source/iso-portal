"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Reiht alle (oder die Dateien eines Systems) nacheinander in die
 * Download-Schlange ein. Fortschritt und Fehler laufen als Job im
 * Admin-Bereich.
 */
export function CacheBulkButton({
  sourceId,
  product,
  label,
  className = "btn btn-sm",
  title,
}: {
  sourceId?: string;
  product?: string;
  label: string;
  className?: string;
  title?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/cache-bulk", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sourceId, product }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        count?: number;
      };
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      const count = data.count ?? 0;
      setMessage(count === 1 ? "1 Datei eingereiht" : `${count} Dateien eingereiht`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className={className}
      onClick={run}
      disabled={busy}
      title={message || title || "Dateien auf den Server herunterladen"}
    >
      {busy ? "…" : message && !busy ? message : label}
    </button>
  );
}