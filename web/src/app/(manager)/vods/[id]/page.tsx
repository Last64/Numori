import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import PageSkeleton from "@/components/PageSkeleton";
import VodReview from "@/components/vod/VodReview";
import { managerWorkspace } from "@/lib/auth";
import { plain } from "@/lib/plain";
import { getVod, listNotes, vodPlayers } from "@/lib/vods";

export const metadata: Metadata = { title: "VOD review · Numori", robots: { index: false, follow: false } };

async function Review({ params, searchParams }: PageProps<"/vods/[id]">) {
  await connection();
  const ws = await managerWorkspace();
  const vod = getVod(Number((await params).id));
  if (!ws || !vod || vod.workspace_id !== ws || !vod.ready) notFound();
  const at = Number((await searchParams).at) || 0;
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 p-4 sm:p-6">
      <Link href="/vods" className="text-sm text-gray-400 hover:text-foreground">
        Toutes les VODs
      </Link>
      <VodReview
        vodId={vod.id}
        src={`/api/vods/${vod.id}/file`}
        title={vod.title}
        notes={plain(listNotes(vod.id))}
        players={vodPlayers(vod).map(({ id, name }) => ({ id, name }))}
        editable
        startAt={at}
      />
    </main>
  );
}

/** Review d'une VOD par le staff : /vods/3 (?at=902 pour ouvrir à 15:02) */
export default function Page(props: PageProps<"/vods/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Review {...props} />
    </Suspense>
  );
}
