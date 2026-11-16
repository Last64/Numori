import PageSkeleton from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import OpponentsPage from "@/components/pages/OpponentsPage";
import { managerWorkspace } from "@/lib/auth";
import { getOpponent, listOpponents } from "@/lib/opponents";
import { plain } from "@/lib/plain";

export const metadata: Metadata = { title: "Adversaires · Numori", robots: { index: false, follow: false } };

export default function Page({ searchParams }: PageProps<"/adversaires">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Opponents searchParams={searchParams} />
    </Suspense>
  );
}

/** La liste et la fiche ouverte arrivent avec la page */
async function Opponents({ searchParams }: { searchParams: PageProps<"/adversaires">["searchParams"] }) {
  await connection();
  const ws = await managerWorkspace();
  if (!ws) return <OpponentsPage initial={null} initialDetail={null} />;
  const list = listOpponents(ws);
  const nom = (await searchParams).nom;
  const name = typeof nom === "string" ? nom : (await searchParams).nouvelle === "1" ? null : (list[0]?.name ?? null);
  return <OpponentsPage initial={plain(list)} initialDetail={name ? plain(getOpponent(ws, name)) : null} />;
}
