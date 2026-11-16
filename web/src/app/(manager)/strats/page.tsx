import PageSkeleton from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import BoardsPage from "@/components/board/BoardsPage";
import { managerWorkspace } from "@/lib/auth";
import { listBoards } from "@/lib/boards";
import { plain } from "@/lib/plain";
import { listTeams } from "@/lib/queries";

export const metadata: Metadata = { title: "Strats · Numori", robots: { index: false, follow: false } };

// rendu à chaque visite, avec la liste des tableaux et les équipes déjà dedans
async function Dynamic() {
  await connection();
  const ws = await managerWorkspace();
  return <BoardsPage initialBoards={ws ? plain(listBoards(ws)) : null} initialTeams={ws ? plain(listTeams(ws)) : null} />;
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dynamic />
    </Suspense>
  );
}
