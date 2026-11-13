import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import MesDispos from "@/components/heatmap/MesDispos";

export const metadata: Metadata = { title: "Mes dispos · Numori", robots: { index: false, follow: false } };

// la grille dépend de la semaine en cours : rendu à chaque visite
async function Dynamic({ searchParams }: { searchParams: PageProps<"/mes-dispos">["searchParams"] }) {
  await connection();
  const { t } = await searchParams;
  if (typeof t !== "string" || !t) {
    return (
      <main className="flex flex-1 items-center justify-center p-6 text-center text-gray-400">
        Ouvre le lien perso envoyé par ton manager.
      </main>
    );
  }
  return <MesDispos token={t} />;
}

/** Lien personnel d'un joueur : /mes-dispos?t=<jeton signé> */
export default function Page({ searchParams }: PageProps<"/mes-dispos">) {
  return (
    <Suspense>
      <Dynamic searchParams={searchParams} />
    </Suspense>
  );
}
