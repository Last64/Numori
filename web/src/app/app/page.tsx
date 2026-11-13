import type { Metadata } from "next";
import AppLauncher from "@/components/AppLauncher";

export const metadata: Metadata = { title: "Numori", robots: { index: false, follow: false } };

/** Point d'entrée de l'appli installée : renvoie vers la bonne page */
export default function Page() {
  return <AppLauncher />;
}
