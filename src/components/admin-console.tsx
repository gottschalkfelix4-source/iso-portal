"use client";

import { useCallback, useEffect, useState } from "react";
import type { JobRow } from "@/lib/types";
import { formatDateTime, humanSize } from "@/lib/util";

export interface SourceInfo {
  id: string;
  name: string;
  enabled: boolean;
  lastRun: string | null;
  status: string | null;
  error: string | null;
  count: number;
}

export interface AdminSettings {
  autoRefresh: boolean;
  intervalHours: number;
  cacheDir: string;
  dataDir: string;
}

export function AdminConsole({
  sources: initialSources,
  jobs: initialJobs,
  settings: initialSettings,
  refreshing,
}: {
  sources: SourceInfo[];
  jobs: JobRow[];
  settings: AdminSettings;
  refreshing: boolean;
}) {
  const [sources, setSources] = useState(initialSources);
  const [jobs, setJobs] = useState(initialJobs);
  const [settings, setSettings] = useState(initialSettings);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const loadJobs = useCallback(async () => {
    try {
      const res = await fetch("/api/jobs", { cache: "no-store" });
      if (res.ok) setJobs((await res.json()) as JobRow[]);
    } catch {
      // still
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(loadJobs, 2500);
    return () => clearInterval(timer);
  }, [loadJobs]);

  async function refresh(only?: string[]) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/refresh", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(only ? { sources: only } : {}),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setMessage("Aktualisierung gestartet – der Fortschritt erscheint unten.");
      setTimeout(loadJobs, 600);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  async function toggle(id: string, enabled: boolean) {
    setSources((current) => current.map((s) => (s.id === id ? { ...s, enabled } : s)));
    await fetch("/api/sources", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, enabled }),
    });
  }

  async function saveSettings() {
    setBusy(true);
    setSaved(false);
    try {
      await fetch("/api/settings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          autoRefresh: settings.autoRefresh,
          intervalHours: settings.intervalHours,
        }),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setBusy(false);
    }
  }

  const running = jobs.find((job) => job.status === "running");

  return (
    <>
      {message && <div className="notice info">{message}</div>}

      <div className="section two-col">
        <div className="panel">
          <div className="panel-head">
            <h2>Quellen</h2>
            <span className="spacer" />
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => refresh()}
              disabled={busy || refreshing || Boolean(running)}
            >
              {refreshing || running ? "Läuft …" : "Alle aktualisieren"}
            </button>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="data">
              <thead>
                <tr>
                  <th>Aktiv</th>
                  <th>Quelle</th>
                  <th className="hide-sm">Letzte Prüfung</th>
                  <th className="hide-sm">Dateien</th>
                  <th style={{ textAlign: "right" }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((source) => (
                  <tr key={source.id}>
                    <td>
                      <button
                        type="button"
                        className="switch"
                        data-on={source.enabled}
                        aria-label={`${source.name} ${source.enabled ? "deaktivieren" : "aktivieren"}`}
                        onClick={() => toggle(source.id, !source.enabled)}
                      />
                    </td>
                    <td>
                      {source.name}
                      {source.error && (
                        <span className="dim" style={{ display: "block", fontSize: 11 }} title={source.error}>
                          {source.error.slice(0, 70)}
                        </span>
                      )}
                    </td>
                    <td className="hide-sm dim">{source.lastRun ? formatDateTime(source.lastRun) : "—"}</td>
                    <td className="hide-sm mono dim">{source.count}</td>
                    <td style={{ textAlign: "right" }}>
                      <span
                        className={`status ${
                          source.status === "ok" ? "ok" : source.status === "error" ? "error" : "idle"
                        }`}
                      >
                        {source.status === "ok" ? "ok" : source.status === "error" ? "Fehler" : "offen"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <div className="panel">
            <div className="panel-head">
              <h2>Automatik</h2>
            </div>
            <div className="field">
              <label>
                Täglich automatisch prüfen
                <span className="hint">Neue Versionen werden ohne Zutun erkannt.</span>
              </label>
              <button
                type="button"
                className="switch"
                data-on={settings.autoRefresh}
                aria-label="Automatik umschalten"
                onClick={() => setSettings((s) => ({ ...s, autoRefresh: !s.autoRefresh }))}
              />
            </div>
            <div className="field">
              <label>Intervall (Stunden)</label>
              <input
                className="input"
                type="number"
                min={1}
                max={168}
                value={settings.intervalHours}
                onChange={(event) =>
                  setSettings((s) => ({ ...s, intervalHours: Number(event.target.value) || 24 }))
                }
              />
            </div>
            <div className="field">
              <button type="button" className="btn btn-sm" onClick={saveSettings} disabled={busy}>
                {saved ? "Gespeichert ✓" : "Speichern"}
              </button>
            </div>
          </div>

          <div className="panel" style={{ marginTop: 16 }}>
            <div className="panel-head">
              <h2>Speicher</h2>
            </div>
            <dl className="kv">
              <dt>Datenbank</dt>
              <dd style={{ wordBreak: "break-all" }}>{settings.dataDir}</dd>
              <dt>Cache</dt>
              <dd style={{ wordBreak: "break-all" }}>{settings.cacheDir}</dd>
            </dl>
          </div>
        </div>
      </div>

      <div className="section" id="jobs">
        <div className="panel">
          <div className="panel-head">
            <h2>Jobs</h2>
            <span className="spacer" />
            <button type="button" className="btn btn-sm btn-ghost" onClick={loadJobs}>
              Aktualisieren
            </button>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="data">
              <thead>
                <tr>
                  <th>Zeit</th>
                  <th>Job</th>
                  <th className="hide-sm">Typ</th>
                  <th style={{ width: 160 }}>Fortschritt</th>
                  <th className="hide-sm">Meldung</th>
                </tr>
              </thead>
              <tbody>
                {jobs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="dim" style={{ textAlign: "center", padding: 24 }}>
                      Noch keine Jobs gelaufen.
                    </td>
                  </tr>
                )}
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td className="dim mono" style={{ whiteSpace: "nowrap" }}>
                      {formatDateTime(job.created_at)}
                    </td>
                    <td>
                      {job.label}
                      {job.type === "cache" && job.total ? (
                        <span className="dim" style={{ display: "block", fontSize: 11 }}>
                          {humanSize(job.bytes)} / {humanSize(job.total)}
                        </span>
                      ) : null}
                    </td>
                    <td className="hide-sm">
                      <span className="badge">{job.type === "cache" ? "cache" : "refresh"}</span>
                    </td>
                    <td>
                      <div className="progress">
                        <span style={{ width: `${Math.round((job.status === "done" ? 1 : job.progress) * 100)}%` }} />
                      </div>
                    </td>
                    <td className="hide-sm">
                      <span
                        className={`status ${
                          job.status === "done" ? "ok" : job.status === "error" ? "error" : "idle"
                        }`}
                        title={job.message ?? undefined}
                      >
                        {job.status === "running" ? "läuft" : job.status === "done" ? "fertig" : "Fehler"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
