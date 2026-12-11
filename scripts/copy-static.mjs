import { cpSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";

/**
 * Next.js legt beim Standalone-Build nur den Server ab. Die statischen Assets
 * müssen daneben kopiert werden – im Dockerfile passiert das ebenfalls, damit
 * `npm start` aber auch lokal funktioniert, erledigt es dieser Schritt.
 */
const root = process.cwd();
const standalone = path.join(root, ".next", "standalone");

if (!existsSync(standalone)) {
  console.log("[build] Kein Standalone-Ordner gefunden – übersprungen.");
  process.exit(0);
}

const staticSource = path.join(root, ".next", "static");
const staticTarget = path.join(standalone, ".next", "static");
mkdirSync(staticTarget, { recursive: true });
cpSync(staticSource, staticTarget, { recursive: true });

const publicSource = path.join(root, "public");
if (existsSync(publicSource)) {
  cpSync(publicSource, path.join(standalone, "public"), { recursive: true });
}

console.log("[build] Statische Assets für den Standalone-Server kopiert.");
