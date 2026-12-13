# ISO Portal

[![container](https://github.com/gottschalkfelix4-source/iso-portal/actions/workflows/container.yml/badge.svg)](https://github.com/gottschalkfelix4-source/iso-portal/actions/workflows/container.yml)
[![ghcr.io](https://img.shields.io/badge/image-ghcr.io-blue)](https://github.com/gottschalkfelix4-source/iso-portal/pkgs/container/iso-portal)

Ein selbst gehosteter Katalog für Betriebssystem-Images. Die Plattform liest die
offiziellen Download-Server der Hersteller aus, erkennt neue Versionen automatisch
und liefert immer den aktuellen Stand – mit Prüfsumme, Datum, Architektur und
optionalem Server-Cache.

Standardmäßig wird **nicht** gespiegelt: Der Download-Button leitet per HTTP 302
zum offiziellen CDN des Herstellers weiter. Wer Dateien lokal vorhalten will,
aktiviert pro Datei den Cache – dann lädt der Server das Image herunter, prüft die
Prüfsumme (SHA-256 oder SHA-1) und liefert es mit Range-Support (resumierbar) aus.

## Funktionen

- **11 Quellen, 110+ Images** – Windows 95 bis 11 (inkl. LTSC und Server 2008 R2
  bis 2025), Ubuntu, Debian, Fedora, Arch, Alpine, Rocky Linux, Linux Mint,
  FreeBSD, OpenBSD.
- **Automatische Erkennung** neuer Releases, täglich per Scheduler, ohne Cron.
- **Windows ohne Fremdquellen** – Microsoft veröffentlicht im Evaluation Center
  direkte CDN-Links (`go.microsoft.com/fwlink` → `software.download.prss…`).
  Diese werden aufgelöst, inklusive Dateiname und Größe.
- **Windows Server 2012 R2 – 2025 offiziell** – auch für die älteren Server
  liefert Microsofts Evaluation Center direkte CDN-Links. Was dort fehlt
  (LTSC, Consumer-Editionen, Windows 95 bis 10), kommt als Archivkopie aus dem
  Internet Archive.
- **Prüfsummen** aus den offiziellen `SHA256SUMS`-Dateien bzw. SHA-1 aus dem
  Archiv; beim Cachen wird die heruntergeladene Datei verifiziert und bei
  Abweichung verworfen.
- **Katalog-UI** mit Kategorien, Suche, Systemdetailseiten und Job-Protokoll.
- **Hybrid-Cache**: pro Datei herunterladen, prüfen, ausliefern – oder löschen.
- **Zugriffsschutz** für die Verwaltung: Katalog und Downloads sind offen; die Admin-Konsole ist
  passwortgeschützt (signiertes Cookie, Rate-Limit beim Login).
- **Docker** für Unraid, Synology, TrueNAS oder jeden Linux-Host (x64/ARM64).

## Quellen

| Quelle | Kategorie | Bezug |
| --- | --- | --- |
| Microsoft Windows 11 Enterprise / LTSC, Server 2012 R2 – 2025 | Windows | Evaluation Center |
| Windows 95–10, 11 Consumer, 10/11 LTSC, Server 2008 R2 | Windows | Internet Archive |
| Ubuntu | Linux | `releases.ubuntu.com` + `SHA256SUMS` |
| Debian | Linux | `cdimage.debian.org` + `SHA256SUMS` |
| Fedora | Linux | `fedoraproject.org/releases.json` |
| Arch Linux | Linux | `archlinux.org/releng/releases/json/` |
| Alpine Linux | Linux | `latest-releases.yaml` |
| Rocky Linux | Linux | `CHECKSUM` |
| Linux Mint | Linux | Kernel.org-Mirror + `sha256sum.txt` |
| FreeBSD | BSD | `download.freebsd.org` + `CHECKSUM.SHA256` |
| OpenBSD | BSD | `cdn.openbsd.org` + `SHA256` |

### Windows 95 bis 11

Microsoft stellt Windows 95 bis 10 nicht mehr zum Download bereit und von
Windows 11 nur die Enterprise-Evaluierung. Der Katalog verlinkt für die
Consumer-Versionen deshalb auf öffentliche Kopien im **Internet Archive** – keine
Microsoft-Server, keine Drittanbieter-Mirrors mit Werbung. Die Dateien werden
mit ihrer SHA-1-Prüfsumme aus den Archiv-Metadaten geführt; beim Cachen wird
sie verifiziert. Die Detailseite weist auf die Herkunft hin.

Verfügbar sind deutsche und englische Fassungen, jeweils x86 und – wo vorhanden
– x64. Das Archiv ist deutlich langsamer als Hersteller-CDN (oft < 1 MB/s), das
Cachen großer Images dauert entsprechend.

Consumer-ISOs von Windows 11 (Home/Pro) sind auf der Microsoft-Seite durch einen
Bot-Schutz („Sentinel“) gesperrt. Der Provider versucht den offiziellen
Connector trotzdem und fällt sonst auf das Evaluation Center zurück. Es werden
keine Drittanbieter-Mirrors verwendet.

## Schnellstart (Entwicklung)

```bash
npm install
npm run dev
```

Produktionsbuild lokal:

```bash
npm run build && npm start   # http://localhost:3000
```

Ohne `PORTAL_PASSWORD` ist auch die Verwaltung offen – nur für die lokale Entwicklung. Katalog und
Downloads funktionieren ohne Passwort.
Beim ersten Start füllt der Scheduler den Katalog nach ca. 20 Sekunden
automatisch, alternativ über **Quellen & Jobs → Alle aktualisieren**.

## Docker

Fertiges Multi-Arch-Image (amd64 + arm64) aus der GitHub Container Registry:

```bash
docker run -d --name iso-portal -p 8080:3000 \
  -e PORTAL_PASSWORD=mein-passwort \
  -e PUID=1000 -e PGID=1000 -e TZ=Europe/Berlin \
  -v /pfad/zu/data:/data \
  -v /pfad/zu/cache:/cache \
  --restart unless-stopped \
  ghcr.io/gottschalkfelix4-source/iso-portal:latest
```

Mit Compose (nutzt das Registry-Image, baut bei Bedarf lokal):

```bash
docker compose up -d
# → http://<server>:8080
```

### Unraid

Das Template liegt unter [`unraid/iso-portal.xml`](unraid/iso-portal.xml).
Im Unraid-Terminal:

```bash
wget -O /boot/config/plugins/dockerMan/templates-user/iso-portal.xml \
  https://raw.githubusercontent.com/gottschalkfelix4-source/iso-portal/main/unraid/iso-portal.xml
```

1. **Docker → Add Container**, unter **Template** `iso-portal` wählen.
2. **Passwort** setzen.
3. **Daten** auf `/mnt/user/appdata/iso-portal` lassen.
4. **ISO-Cache** auf `/mnt/user/isos` legen – oder den Pfad entfernen, wenn
   ausschließlich weitergeleitet werden soll.
5. **Apply**, danach über das Container-Icon → **WebUI** öffnen.

Updates: **Docker → Check for Updates** (oder `docker compose pull`).

## Konfiguration

| Variable | Bedeutung |
| --- | --- |
| `PORTAL_PASSWORD` | **Pflicht im Betrieb.** Passwort für die Admin-Konsole (Quellen, Cache, Jobs). |
| `COOKIE_SECURE` | `1`, wenn die Seite nur über HTTPS erreichbar ist. |
| `DATA_DIR` | Ordner für Datenbank und Einstellungen (Standard `/data`). |
| `CACHE_DIR` | Ordner für heruntergeladene Images (Standard `/cache`). |
| `PUID` / `PGID` | Besitzer der geschriebenen Dateien (Unraid: `99` / `100`). |
| `UMASK` | Dateirechte neuer Dateien (Standard `022`). |
| `TZ` | Zeitzone für den Scheduler. |

Die Einstellungen für die Automatik (an/aus, Intervall) liegen in der Datenbank
und sind über die Weboberfläche änderbar.

## Bedienung

Katalog, Suche und Downloads sind ohne Anmeldung nutzbar. Die Verwaltung (Quellen, Cache, Jobs)
verlangt das Passwort aus `PORTAL_PASSWORD`.

- **Katalog** – Kacheln je System mit der neuesten Version, Editionen und
  Architekturen. Klick auf „Holen“ startet den Download, „Details“ zeigt alle
  Versionen inklusive Prüfsummen.
- **Details** – pro Datei: `Download` (Redirect oder Cache) und `Cachen`.
  Ist eine Datei im Cache, wird sie mit `Content-Disposition`, `Accept-Ranges`
  und `206 Partial Content` ausgeliefert.
- **Quellen & Jobs** – Quellen einzeln abschalten, Aktualisierung starten,
  Fortschritt und Fehler pro Quelle sowie alle Jobs einsehen.

## HTTP-Endpunkte

| Endpunkt | Zweck |
| --- | --- |
| `GET /api/catalog?category=&q=` | Katalog als JSON |
| `GET /api/download/:id` | Download (302 zum Hersteller oder Cache-Stream) |
| `POST /api/refresh` | Aktualisierung starten (`{"sources":["windows"]}` optional) |
| `GET /api/jobs` | Letzte Jobs |
| `POST/DELETE /api/cache/:id` | Datei cachen bzw. Cache löschen |
| `POST /api/sources` | Quelle aktivieren/deaktivieren |
| `POST /api/settings` | Automatik konfigurieren |
| `GET /api/health` | Healthcheck für Docker |

## Aufbau

```
src/
  app/            Seiten (Katalog, Systemdetail, Admin, Login) und API-Routen
  components/     UI-Komponenten (Karten, Cache-Button, Admin-Konsole)
  lib/
    providers/    Quellen-Adapter – je Hersteller eine Datei
    db.ts         SQLite (node:sqlite), Schema und Abfragen
    refresh.ts    Aktualisierungslauf, Deduplizierung, Aufräumen
    cache.ts      Download mit Fortschritt und SHA-256-Verifikation
    scheduler.ts  Tägliche Prüfung
unraid/           Unraid-Template und Icon
scripts/          Build-Hilfen (Assets kopieren, Icon erzeugen)
.github/          CI: Typprüfung und Multi-Arch-Image nach ghcr.io
```

**Neue Quelle ergänzen:** Datei unter `src/lib/providers/` anlegen, `Provider`
implementieren (liefert eine Liste von `IsoFile`), in `providers/index.ts`
registrieren. Der Rest – Datenbank, UI, Deduplizierung, „latest“-Erkennung –
läuft automatisch.

## Rechtliches

Das Portal speichert keine Images, solange der Cache nicht aktiviert wird, und
verlinkt auf die Server der jeweiligen Hersteller. Ausnahme: Windows 95 bis 10,
die Microsoft nicht mehr anbietet – dort wird auf öffentliche Kopien im Internet
Archive verwiesen. Diese Images sind weiterhin urheberrechtlich geschützt, die
Nutzung erfolgt auf eigene Verantwortung und ersetzt keine Lizenz.

Beim Cachen gelten die Lizenzbedingungen des jeweiligen Systems (z. B.
Windows-Evaluierung: 90 Tage). Eine Weitergabe gecachter Dateien an Dritte ist
nicht vorgesehen – der Zugriff ist per Passwort geschützt.
