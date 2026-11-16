import type { Metadata } from "next";
import LaunchLoader from "@/components/LaunchLoader";
import { connection } from "next/server";
import { Suspense } from "react";
import PlayerSpace from "@/components/heatmap/PlayerSpace";
import { DiscordMark } from "@/components/BrandMarks";
import { LogoMark } from "@/components/Logo";
import { plain } from "@/lib/plain";
import { playerDiscordId, playerSpace } from "@/lib/playerSpace";

export const metadata: Metadata = { title: "Espace joueur · Numori", robots: { index: false, follow: false } };

const MESSAGES: Record<string, string> = {
  annule: "Connexion annulée.",
  erreur: "Discord n'a pas répondu, réessaie.",
};

/** Espace joueur : connexion avec Discord, toutes ses équipes sur une page */
export default function Page({ searchParams }: PageProps<"/joueur">) {
  return (
    <Suspense
      fallback={
        <main className="relative flex-1">
          <LaunchLoader label="Ouverture de ton espace" />
        </main>
      }
    >
      <Space searchParams={searchParams} />
    </Suspense>
  );
}

async function Space({ searchParams }: { searchParams: PageProps<"/joueur">["searchParams"] }) {
  await connection();
  const discordId = await playerDiscordId();
  if (discordId) return <PlayerSpace teams={plain(playerSpace(discordId))} />;
  const { discord } = await searchParams;
  const message = typeof discord === "string" ? MESSAGES[discord] : undefined;
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="card w-full max-w-sm space-y-4 p-6 text-center">
        <LogoMark className="mx-auto h-10 w-10" />
        <h1 className="text-lg font-semibold">Espace joueur</h1>
        <p className="text-sm text-gray-400">
          Toutes tes équipes sur une seule page, même dans plusieurs clubs : tes convocations, et tes dispos remplies une seule fois. Sans mot de passe.
        </p>
        {message && <p className="rounded-md bg-sunken p-3 text-sm text-gray-300">{message}</p>}
        <a href="/api/auth/discord/start?mode=playerlogin" className="btn-ghost w-full py-2.5">
          <DiscordMark className="h-4 w-4" /> Connexion avec Discord
        </a>
        <p className="text-xs text-muted">Pas de compte ? Le lien d&apos;équipe posté par ton manager suffit pour répondre et donner tes dispos.</p>
      </div>
    </main>
  );
}
