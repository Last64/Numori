import PageSkeleton from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import StatsPage from "@/components/pages/StatsPage";
import { managerWorkspace } from "@/lib/auth";
import { plain } from "@/lib/plain";
import { listTeams } from "@/lib/queries";
import { teamStats } from "@/lib/stats";

export const metadata: Metadata = { title: "Stats · Numori", robots: { index: false, follow: false } };

// rendu à chaque visite, avec les équipes et les stats de la première équipe (90 jours) déjà dedans
async function Dynamic() {
  await connection();
  const ws = await managerWorkspace();
  const teams = ws ? listTeams(ws) : null;
  const stats = ws && teams?.[0] ? teamStats(teams[0].id, ws, 90) : null;
  return <StatsPage initialTeams={teams ? plain(teams) : null} initialStats={stats ? plain(stats) : null} />;
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dynamic />
    </Suspense>
  );
}
