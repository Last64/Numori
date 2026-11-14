import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import ServiceWorker from "@/components/ServiceWorker";
import { ToastProvider } from "@/components/Toast";
import { SITE_URL } from "@/lib/siteUrl";
import "./globals.css";

// interface et titres : Inter, lisible en petit ; horaires et scores : JetBrains Mono (chiffres de même largeur)
const body = Inter({ variable: "--font-body", subsets: ["latin"] });
const code = JetBrains_Mono({ variable: "--font-code", subsets: ["latin"], weight: ["400", "500"], preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Numori",
  description: "Planning des équipes esport : matchs, scrims, dispos des joueurs, stats et strats, avec un bot Discord pour les rappels.",
  openGraph: { siteName: "Numori", locale: "fr_FR", type: "website" },
  // appli installée sur iPhone (« Sur l'écran d'accueil »)
  appleWebApp: { capable: true, title: "Numori", statusBarStyle: "black" },
  icons: { apple: "/pwa-icon/180" },
};

export const viewport: Viewport = { themeColor: "#0f1115" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  const fonts = [body, code].map((f) => f.variable).join(" ");
  return (
    <html lang="fr" className={`${fonts} h-full antialiased`}>
      <body className="min-h-full flex flex-col lg:has-[.app-sidebar]:pl-60">
        <ToastProvider>{children}</ToastProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
