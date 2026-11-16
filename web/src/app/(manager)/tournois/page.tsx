import PageSkeleton from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import TournamentsPage from "@/components/tournament/TournamentsPage";
import { managerWorkspace } from "@/lib/auth";
import { listTeams } from "@/lib/queries";
import { listTournaments } from "@/lib/tournaments";
import { plain } from "@/lib/plain";

export const metadata: Metadata = { title: "Tournois · Numori", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Tournaments />
    </Suspense>
  );
}

/** La liste arrive avec la page : le formulaire ne descend plus quand elle se charge */
async function Tournaments() {
  await connection();
  const ws = await managerWorkspace();
  return <TournamentsPage initial={ws ? plain(listTournaments(ws)) : null} initialTeams={ws ? plain(listTeams(ws)) : null} />;
}
