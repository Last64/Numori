import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DiscordMark } from "@/components/BrandMarks";
import { LogoMark } from "@/components/Logo";
import { teamByJoinToken } from "@/lib/teamLink";

export const metadata: Metadata = { title: "Rejoindre l'équipe · Numori", robots: { index: false, follow: false } };

/** Lien d'équipe posté dans le salon Discord : chaque joueur choisit son pseudo et arrive sur sa page perso */
export default function Page({ params }: PageProps<"/equipe/[token]">) {
  return (
    <Suspense>
      <Join params={params} />
    </Suspense>
  );
}

async function Join({ params }: { params: PageProps<"/equipe/[token]">["params"] }) {
  await connection();
  const { token } = await params;
  const team = teamByJoinToken(token);
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="card w-full max-w-sm space-y-5 p-6">
        <div className="text-center">
          <LogoMark className="mx-auto h-10 w-10" />
          {team ? (
            <>
              <h1 className="mt-4 text-lg font-semibold">
                <span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: team.color }} aria-hidden />
                {team.name}
              </h1>
              <p className="mt-1 text-sm text-gray-400">Choisis ton pseudo pour ouvrir ta page : tes convocations et tes dispos de la semaine.</p>
            </>
          ) : (
            <>
              <h1 className="mt-4 text-lg font-semibold">Lien introuvable</h1>
              <p className="mt-1 text-sm text-gray-400">Ce lien d&apos;équipe a été changé ou n&apos;existe pas. Demande le nouveau lien à ton manager.</p>
            </>
          )}
        </div>
        {team &&
          (team.players.length ? (
            <ul className="space-y-2">
              {team.players.map((p) => (
                <li key={p.id}>
                  <a href={`/api/join/${encodeURIComponent(token)}?p=${p.id}`} className="btn-ghost w-full justify-between py-2.5">
                    <span className={p.sub ? "text-gray-400" : ""}>{p.name}</span>
                    <span className="flex items-center gap-1.5 text-xs text-muted">
                      {p.sub && "remplaçant"}
                      {p.discord && <DiscordMark className="h-3.5 w-3.5" />}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-md bg-sunken p-3 text-center text-sm text-gray-400">Le roster est vide pour l&apos;instant. Demande à ton manager de t&apos;ajouter.</p>
          ))}
        {team && team.players.some((p) => p.discord) && (
          <p className="text-center text-xs text-muted">Les pseudos marqués du logo Discord se confirment avec Discord, pour que personne ne réponde à ta place.</p>
        )}
      </div>
    </main>
  );
}
