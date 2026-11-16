import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import ServiceWorker from "@/components/ServiceWorker";
import { ToastProvider } from "@/components/Toast";
import { SITE_URL } from "@/lib/siteUrl";
import "./globals.css";
// DA de chaque jeu, appliquée quand une page est filtrée sur ce jeu (<html data-game="…">)
import "./themes/valorant.css";
import "./themes/lol.css";
import "./themes/cs2.css";
import "./themes/rocketleague.css";

// interface et titres : Inter, lisible en petit ; horaires et scores : JetBrains Mono (chiffres de même largeur)
// fichiers dans app/fonts : la construction ne dépend plus de Google Fonts
const body = localFont({ src: "./fonts/inter-latin.woff2", variable: "--font-body", weight: "100 900", display: "swap" });
const code = localFont({ src: "./fonts/jetbrains-mono-latin.woff2", variable: "--font-code", weight: "400 500", display: "swap", preload: false, fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"] });
// titres des pages d'un jeu (app/themes) : polices libres dans l'esprit de chaque jeu, chargées seulement si la page les affiche
const valorant = localFont({ src: "./fonts/valorant-barlow-condensed-600.woff2", variable: "--font-valorant", weight: "600", display: "swap", preload: false });
const lol = localFont({ src: "./fonts/lol-cinzel-600.woff2", variable: "--font-lol", weight: "600", display: "swap", preload: false });
const cs2 = localFont({ src: "./fonts/cs2-rajdhani-700.woff2", variable: "--font-cs2", weight: "700", display: "swap", preload: false });
const rocketleague = localFont({ src: "./fonts/rocketleague-exo2-700-italic.woff2", variable: "--font-rocketleague", weight: "700", style: "italic", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Numori",
  description: "Planning des équipes esport : matchs, scrims, dispos des joueurs, stats et strats, avec un bot Discord pour les rappels.",
  openGraph: { siteName: "Numori", locale: "fr_FR", type: "website" },
  // appli installée sur iPhone (« Sur l'écran d'accueil »)
  appleWebApp: { capable: true, title: "Numori", statusBarStyle: "black" },
  icons: { icon: { url: "/icon.svg", type: "image/svg+xml" }, apple: "/pwa-icon/180" },
};

export const viewport: Viewport = { themeColor: "#0f1115" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  const fonts = [body, code, valorant, lol, cs2, rocketleague].map((f) => f.variable).join(" ");
  return (
    <html lang="fr" className={`${fonts} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <ToastProvider>{children}</ToastProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
