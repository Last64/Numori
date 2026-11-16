import PageSkeleton from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import SupportPage from "@/components/support/SupportPage";

export const metadata: Metadata = { title: "Support · Numori", robots: { index: false, follow: false } };

// rendu à chaque visite : la page arrive déjà dessinée au lieu d'attendre le JavaScript sur le téléphone
async function Dynamic() {
  await connection();
  return <SupportPage />;
}

/** Centre de support : tickets, guides et état des services (la vue est dans l'adresse) */
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dynamic />
    </Suspense>
  );
}
