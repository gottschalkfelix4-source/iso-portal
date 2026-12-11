import { failStaleJobs, getSetting, getSource, setSetting, stats } from "./db";
import { providers } from "./providers";
import { isRefreshing, refreshNow } from "./refresh";

const store = globalThis as unknown as {
  __isoScheduler?: ReturnType<typeof setInterval>;
  __isoTickRunning?: boolean;
};

const CHECK_EVERY_MS = 5 * 60 * 1000;
const EMPTY_RETRY_MS = 15 * 60 * 1000;

function lastAutoRefreshMs(): number {
  const last = getSetting("last_auto_refresh");
  const time = last ? new Date(last).getTime() : 0;
  return Number.isFinite(time) ? time : 0;
}

/**
 * Läuft bei jedem Tick. Gründe für einen Lauf, unabhängig von Zeitplan:
 * - der Katalog ist leer (mit Wartezeit, damit fehlgeschlagene Läufe wiederholt werden)
 * - eine Quelle wurde noch nie geprüft (neue Provider in bestehenden Installationen)
 */
async function tick(): Promise<void> {
  if (store.__isoTickRunning || isRefreshing()) return;
  store.__isoTickRunning = true;

  try {
    failStaleJobs();

    const empty = stats().files === 0;
    const sinceLast = Date.now() - lastAutoRefreshMs();
    const unseenSource = providers.some((provider) => !getSource(provider.id)?.last_run);

    if ((empty && sinceLast >= EMPTY_RETRY_MS) || unseenSource) {
      setSetting("last_auto_refresh", new Date().toISOString());
      await refreshNow();
      return;
    }

    if (getSetting("auto_refresh") === "0") return;

    const hours = Number(getSetting("refresh_hours") || 24) || 24;
    if (sinceLast < hours * 3600_000) return;

    setSetting("last_auto_refresh", new Date().toISOString());
    await refreshNow();
  } catch (error) {
    console.error("[iso-portal] Automatik fehlgeschlagen:", error);
  } finally {
    store.__isoTickRunning = false;
  }
}

export function startScheduler(): void {
  if (store.__isoScheduler) return;

  store.__isoScheduler = setInterval(() => {
    void tick();
  }, CHECK_EVERY_MS);
  (store.__isoScheduler as unknown as { unref?: () => void }).unref?.();

  // Erster Lauf kurz nach dem Start: füllt leere Kataloge und neue Quellen.
  const timer = setTimeout(() => {
    void tick();
  }, 20_000);
  (timer as unknown as { unref?: () => void }).unref?.();
}
