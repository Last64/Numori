import type { Metadata } from "next";
import LaunchLoader from "@/components/LaunchLoader";
import { connection } from "next/server";
import { Suspense } from "react";
import MesDispos from "@/components/heatmap/MesDispos";
import { LogoMark } from "@/components/Logo";
import { unsign, verifyPlayerToken } from "@/lib/auth";
import { playerEvents, playerStats, playerWeek } from "@/lib/playerPage";
import { getPlayer } from "@/lib/slots";
import { plain } from "@/lib/plain";

export const metadata: Metadata = { title: "Mes dispos · Numori", robots: { index: false, follow: false } };

// la grille dépend de la semaine en cours : rendu à chaque visite
async function Dynamic({ searchParams }: { searchParams: PageProps<"/mes-dispos">["searchParams"] }) {
  await connection();
  const { t, choix, discord } = await searchParams;
  if (typeof t === "string" && t) {
    // tout arrive avec la page : pas de « Chargement… » ni de blocs qui se poussent sur le téléphone
    const id = verifyPlayerToken(t);
    const player = id ? getPlayer(id, null) : null;
    return <MesDispos token={t} initial={player ? plain(playerWeek(player)) : null} initialEvents={player ? plain(playerEvents(player)) : null} stats={player ? plain(playerStats(player)) : null} />;
  }

  // retrouvé avec Discord, joueur dans plusieurs équipes : une liste signée de liens neufs
  let teams: { team: string; name: string; t: string }[] = [];
  if (typeof choix === "string") {
    try {
      teams = JSON.parse(unsign(choix) ?? "[]");
    } catch {
      teams = [];
    }
  }
  const message =
    discord === "inconnu"
      ? "Ce compte Discord n'est relié à aucun joueur. Ouvre le lien d'équipe posté par ton manager."
      : discord === "erreur"
        ? "Discord n'a pas répondu, réessaie."
        : null;
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="card w-full max-w-sm space-y-4 p-6 text-center">
        <LogoMark className="mx-auto h-10 w-10" />
        {teams.length ? (
          <>
            <h1 className="text-lg font-semibold">Choisis ton équipe</h1>
            <ul className="space-y-2 text-left">
              {teams.map((x) => (
                <li key={x.t}>
                  <a href={`/mes-dispos?t=${encodeURIComponent(x.t)}`} className="btn-ghost w-full justify-between">
                    <span>{x.team}</span>
                    <span className="text-muted">{x.name}</span>
                  </a>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <h1 className="text-lg font-semibold">Mes dispos</h1>
            <p className="text-sm text-gray-400">Ouvre le lien d&apos;équipe posté par ton manager dans le salon Discord, puis choisis ton pseudo. Si tu as relié ton compte Discord, tu peux aussi retrouver ta page avec.</p>
            {message && <p className="rounded-md bg-sunken p-3 text-sm text-gray-300">{message}</p>}
            <a href="/api/auth/discord/start?mode=recover" className="btn-primary w-full">
              Retrouver ma page avec Discord
            </a>
          </>
        )}
      </div>
    </main>
  );
}

/** Lien personnel d'un joueur : /mes-dispos?t=<jeton signé> */
export default function Page({ searchParams }: PageProps<"/mes-dispos">) {
  return (
    <Suspense
      fallback={
        <main className="relative flex-1">
          <LaunchLoader label="Ouverture de ta page" />
        </main>
      }
    >
      <Dynamic searchParams={searchParams} />
    </Suspense>
  );
}
