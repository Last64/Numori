import PageSkeleton from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { Suspense } from "react";
import BoardEditor from "@/components/board/BoardEditor";

export const metadata: Metadata = { title: "Tableau de strat · Numori", robots: { index: false, follow: false } };

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BoardEditor id={Number(id)} />;
}

/** Éditeur d'un tableau de strat : /strats/3 */
export default function Page({ params }: PageProps<"/strats/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Editor params={params} />
    </Suspense>
  );
}
