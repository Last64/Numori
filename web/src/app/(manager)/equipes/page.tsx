import PageSkeleton from "@/components/PageSkeleton";
import { connection } from "next/server";
import { Suspense } from "react";
import { managerWorkspace } from "@/lib/auth";
import { listTeams } from "@/lib/queries";
import TeamsClient from "./TeamsClient";
import { plain } from "@/lib/plain";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Teams />
    </Suspense>
  );
}

/** Les équipes arrivent avec la page : pas d'attente « Chargement… » après l'affichage */
async function Teams() {
  await connection();
  const ws = await managerWorkspace();
  return <TeamsClient initial={ws ? plain(listTeams(ws)) : null} />;
}
