import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import ErrorReporter from "@/components/ErrorReporter";
import ServiceWorker from "@/components/ServiceWorker";
import { ToastProvider } from "@/components/Toast";
import { SITE_URL } from "@/lib/siteUrl";
import "./globals.css";
// couleur de chaque jeu (liseré, bandeau, badge) quand une page est filtrée sur ce jeu (<html data-game="…">)
import "./themes/valorant.css";
import "./themes/lol.css";
import "./themes/cs2.css";
import "./themes/rocketleague.css";

// interface : Inter, lisible en petit ; titres : Archivo Black en capitales ; horaires et scores : JetBrains Mono (chiffres de même largeur)
// fichiers dans app/fonts : la construction ne dépend plus de Google Fonts
const body = localFont({ src: "./fonts/inter-latin.woff2", variable: "--font-body", weight: "100 900", display: "swap" });
const brand = localFont({ src: "./fonts/archivo-black-latin.woff2", variable: "--font-brand", weight: "400", display: "swap", fallback: ["Arial Black", "Inter", "system-ui", "sans-serif"] });
const code = localFont({ src: "./fonts/jetbrains-mono-latin.woff2", variable: "--font-code", weight: "400 500", display: "swap", preload: false, fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Numori",
  description: "Planning des équipes esport : matchs, scrims, dispos des joueurs, stats et strats, avec un bot Discord pour les rappels.",
  openGraph: { siteName: "Numori", locale: "fr_FR", type: "website" },
  // appli installée sur iPhone (« Sur l'écran d'accueil »)
  appleWebApp: { capable: true, title: "Numori", statusBarStyle: "black" },
  icons: { icon: { url: "/icon.svg", type: "image/svg+xml" }, apple: "/pwa-icon/180" },
};

export const viewport: Viewport = { themeColor: "#0d1120" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  const fonts = [body, brand, code].map((f) => f.variable).join(" ");
  return (
    <html lang="fr" className={`${fonts} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <ToastProvider>{children}</ToastProvider>
        <ServiceWorker />
        <ErrorReporter />
      </body>
    </html>
  );
}
