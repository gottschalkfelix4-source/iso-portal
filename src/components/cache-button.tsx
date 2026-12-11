"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function CacheButton({
  fileId,
  state,
  ready,
}: {
  fileId: string;
  state: string;
  ready?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const cached = state === "ready" || ready;
  const working = state === "downloading" || state === "queued" || busy || pending;

  async function run(action: "cache" | "delete") {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/cache/${fileId}`, {
        method: action === "cache" ? "POST" : "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; jobId?: string };
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setMessage(action === "cache" ? "Eingereiht" : "Gelöscht");
      startTransition(() => router.refresh());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  if (cached) {
    return (
      <button
        type="button"
        className="btn btn-sm"
        onClick={() => run("delete")}
        disabled={working}
        title="Aus dem Cache löschen"
      >
        {working ? "…" : "Im Cache"}
      </button>
    );
  }

  return (
    <button
      type="button"
      className="btn btn-sm"
      onClick={() => run("cache")}
      disabled={working}
      title={message || "Auf diesen Server herunterladen und Prüfsumme verifizieren"}
    >
      {working ? (state === "downloading" ? "Lädt…" : "…") : "Cachen"}
    </button>
  );
}
