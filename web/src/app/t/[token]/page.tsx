import type { Metadata } from "next";
import { Suspense } from "react";
import TournamentView from "@/components/tournament/TournamentView";

export const metadata: Metadata = { title: "Tournoi · Numori", robots: { index: false, follow: false } };

async function View({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <TournamentView token={token} />;
}

/** Tableau d'un tournoi partagé, en lecture seule : /t/<jeton> */
export default function Page({ params }: PageProps<"/t/[token]">) {
  return (
    <Suspense>
      <View params={params} />
    </Suspense>
  );
}
