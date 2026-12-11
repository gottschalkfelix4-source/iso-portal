import { failStaleJobs, getSetting, setSetting, stats } from "./db";
import { isRefreshing, refreshNow } from "./refresh";

const store = globalThis as unknown as {
  __isoScheduler?: ReturnType<typeof setInterval>;
  __isoTickRunning?: boolean;
};

const CHECK_EVERY_MS = 5 * 60 * 1000;

async function tick(firstRun = false): Promise<void> {
  if (store.__isoTickRunning || isRefreshing()) return;
  store.__isoTickRunning = true;

  try {
    failStaleJobs();

    const empty = stats().files === 0;
    const initialised = getSetting("first_run_done") === "1";

    if (firstRun && empty && !initialised) {
      setSetting("first_run_done", "1");
      setSetting("last_auto_refresh", new Date().toISOString());
      await refreshNow();
      return;
    }

    if (getSetting("auto_refresh") === "0") return;

    const hours = Number(getSetting("refresh_hours") || 24) || 24;
    const last = getSetting("last_auto_refresh");
    const lastTime = last ? new Date(last).getTime() : 0;
    if (Number.isFinite(lastTime) && Date.now() - lastTime < hours * 3600_000) return;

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

  // Erster Lauf: füllt einen leeren Katalog automatisch.
  const timer = setTimeout(() => {
    void tick(true);
  }, 20_000);
  (timer as unknown as { unref?: () => void }).unref?.();
}
