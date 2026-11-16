import PageSkeleton from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import ScrimsPage from "@/components/pages/ScrimsPage";
import { managerWorkspace } from "@/lib/auth";
import { plain } from "@/lib/plain";
import { listTeams } from "@/lib/queries";
import { myOffers, myRequests, openOffers } from "@/lib/scrims";

export const metadata: Metadata = { title: "Scrims · Numori", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Scrims />
    </Suspense>
  );
}

async function Scrims() {
  await connection();
  const ws = await managerWorkspace();
  if (!ws) redirect("/login?erreur=session");
  return <ScrimsPage initial={plain({ open: openOffers(ws), mine: myOffers(ws), requests: myRequests(ws) })} teams={plain(listTeams(ws))} />;
}
