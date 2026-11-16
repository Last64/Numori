import PageSkeleton from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { Suspense } from "react";
import TournamentView from "@/components/tournament/TournamentView";

export const metadata: Metadata = { title: "Tournoi · Numori", robots: { index: false, follow: false } };

async function View({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TournamentView id={Number(id)} />;
}

/** Tableau ou classement d'un tournoi : /tournois/2 */
export default function Page({ params }: PageProps<"/tournois/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <View params={params} />
    </Suspense>
  );
}
