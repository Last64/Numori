import PageSkeleton from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import MatchPage from "@/components/match/MatchPage";
import { managerWorkspace } from "@/lib/auth";
import { lastImportAttempt, valorantImportConfigured } from "@/lib/importers/valorant";
import { plain } from "@/lib/plain";
import { getEvent, headToHead, listTeams } from "@/lib/queries";

export const metadata: Metadata = { title: "Match · Numori", robots: { index: false, follow: false } };

// la page dépend de l'heure (à venir, en cours, terminé) : rendu à chaque visite, avec l'événement déjà dedans
async function DynamicMatch({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const id = Number((await params).id);
  const ws = await managerWorkspace();
  const event = ws ? getEvent(id, ws) : null;
  const initial =
    ws && event
      ? plain({ event, teams: listTeams(ws), importInfo: { configured: valorantImportConfigured(), lastAttempt: lastImportAttempt(id) }, history: headToHead(event) })
      : null;
  return <MatchPage id={id} initial={initial} />;
}

/** Page d'un match, d'un scrim ou de tout autre événement : /matchs/12 */
export default function Page({ params }: PageProps<"/matchs/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DynamicMatch params={params} />
    </Suspense>
  );
}
