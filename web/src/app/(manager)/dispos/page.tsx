import PageSkeleton from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import DisposPage from "@/components/pages/DisposPage";
import { managerWorkspace } from "@/lib/auth";
import { teamWeekGrid } from "@/lib/dispos";
import { weekStartOf } from "@/lib/heatmap";
import { plain } from "@/lib/plain";
import { listTeams } from "@/lib/queries";

export const metadata: Metadata = { title: "Dispos · Numori", robots: { index: false, follow: false } };

// la page dépend de la date du jour : rendu à chaque visite, avec les équipes et la grille de la première équipe déjà dedans
async function Dynamic() {
  await connection();
  const ws = await managerWorkspace();
  const teams = ws ? listTeams(ws) : null;
  const grid = ws && teams?.[0] ? teamWeekGrid(ws, teams[0].id, weekStartOf(new Date())) : null;
  return <DisposPage initialTeams={teams ? plain(teams) : null} initialGrid={grid ? plain(grid) : null} />;
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dynamic />
    </Suspense>
  );
}
