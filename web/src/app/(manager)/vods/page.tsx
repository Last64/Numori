import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import PageSkeleton from "@/components/PageSkeleton";
import VodsPage from "@/components/vod/VodsPage";
import { managerWorkspace } from "@/lib/auth";
import { plain } from "@/lib/plain";
import { listTeams } from "@/lib/queries";

export const metadata: Metadata = { title: "VOD review · Numori", robots: { index: false, follow: false } };

async function Dynamic() {
  await connection();
  const ws = await managerWorkspace();
  return <VodsPage teams={ws ? plain(listTeams(ws)) : []} />;
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dynamic />
    </Suspense>
  );
}
