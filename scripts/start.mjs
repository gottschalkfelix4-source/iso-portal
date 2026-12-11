import { spawn } from "node:child_process";
import path from "node:path";
import { existsSync } from "node:fs";

/**
 * Startet den Standalone-Server mit Datenverzeichnis im Projektordner.
 * Ohne das landet die Datenbank in .next/standalone/data und blockiert
 * den nächsten Build (Windows: gesperrte SQLite-Datei).
 */
const root = process.cwd();
const server = path.join(root, ".next", "standalone", "server.js");

if (!existsSync(server)) {
  console.error("[start] Kein Build gefunden. Bitte zuerst `npm run build` ausführen.");
  process.exit(1);
}

const env = {
  ...process.env,
  DATA_DIR: process.env.DATA_DIR || path.join(root, "data"),
};

const child = spawn(process.execPath, [server], { stdio: "inherit", env });
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
