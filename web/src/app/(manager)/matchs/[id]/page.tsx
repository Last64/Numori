import PageSkeleton from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import MatchPage from "@/components/match/MatchPage";

export const metadata: Metadata = { title: "Match · Numori", robots: { index: false, follow: false } };

// la page dépend de l'heure (à venir, en cours, terminé) : rendu à chaque visite
async function DynamicMatch({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  return <MatchPage id={Number(id)} />;
}

/** Page d'un match, d'un scrim ou de tout autre événement : /matchs/12 */
export default function Page({ params }: PageProps<"/matchs/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DynamicMatch params={params} />
    </Suspense>
  );
}
