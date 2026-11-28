import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import LaunchLoader from "@/components/LaunchLoader";
import { LogoMark } from "@/components/Logo";
import VodReview from "@/components/vod/VodReview";
import { managerWorkspace, verifyPlayerToken } from "@/lib/auth";
import { plain } from "@/lib/plain";
import { playerDiscordId } from "@/lib/playerSpace";
import { getVod, listNotes, vodPlayers, vodViewer } from "@/lib/vods";

export const metadata: Metadata = { title: "VOD · Numori", robots: { index: false, follow: false } };

/**
 * Lien posté par le bot quand un joueur est mentionné : /vod/3?at=902. Le joueur y entre avec son lien perso (?t=,
 * depuis la notification) ou son espace joueur Discord ; le staff du club est renvoyé vers sa page de review.
 */
async function View({ params, searchParams }: PageProps<"/vod/[id]">) {
  await connection();
  const sp = await searchParams;
  const at = Number(sp.at) || 0;
  const vod = getVod(Number((await params).id));
  const ws = await managerWorkspace();
  if (vod && ws === vod.workspace_id) redirect(`/vods/${vod.id}${at ? `?at=${at}` : ""}`);
  const viewer = vod?.ready ? vodViewer(vod, { ws, playerId: verifyPlayerToken(typeof sp.t === "string" ? sp.t : null), discordId: await playerDiscordId() }) : null;

  if (!vod || !viewer || viewer.kind !== "player") {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <div className="card w-full max-w-sm space-y-4 p-6 text-center">
          <LogoMark className="mx-auto h-10 w-10" />
          <h1 className="text-lg font-semibold">VOD indisponible</h1>
          <p className="text-sm text-gray-400">
            {vod
              ? "Connecte-toi à ton espace joueur avec Discord pour la regarder, ou ouvre-la depuis ta notification."
              : "Cette VOD n'existe plus : elles sont effacées 30 jours après leur dépôt."}
          </p>
          {vod && (
            <a href="/joueur" className="btn-primary w-full">
              Espace joueur
            </a>
          )}
        </div>
      </main>
    );
  }
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
      <VodReview
        vodId={vod.id}
        src={`/api/vods/${vod.id}/file?t=${encodeURIComponent(viewer.token)}`}
        title={vod.title}
        notes={plain(listNotes(vod.id))}
        players={vodPlayers(vod).map(({ id, name }) => ({ id, name }))}
        editable={false}
        startAt={at}
      />
    </main>
  );
}

export default function Page(props: PageProps<"/vod/[id]">) {
  return (
    <Suspense
      fallback={
        <main className="relative flex-1">
          <LaunchLoader label="Chargement de la VOD" />
        </main>
      }
    >
      <View {...props} />
    </Suspense>
  );
}
