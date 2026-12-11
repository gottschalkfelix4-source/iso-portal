import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ISO Portal – System-Images direkt vom Hersteller",
  description:
    "Automatisch gepflegter Katalog offizieller Betriebssystem-Images: Windows, Linux und BSD. Direkt vom Hersteller, mit Prüfsummen und optionalem Cache.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
