import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { GameBadge } from "@/components/GameSelect";
import Logo from "@/components/Logo";
import { clubPage, type ClubPage } from "@/lib/clubPage";
import { getGame } from "@/lib/games";
import { EVENT_TYPE_INFO } from "@/lib/labels";

const OUTCOME = { W: { letter: "V", color: "#4f9e72" }, L: { letter: "D", color: "#d0595f" }, D: { letter: "N", color: "#94a3b8" } } as const;
const PARIS = { timeZone: "Europe/Paris" } as const;
const day = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { ...PARIS, weekday: "short", day: "numeric", month: "short" });
const time = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { ...PARIS, hour: "2-digit", minute: "2-digit" });

export async function generateMetadata({ params }: PageProps<"/club/[slug]">): Promise<Metadata> {
  await connection();
  const club = clubPage((await params).slug);
  if (!club) return { title: "Club introuvable · Numori", robots: { index: false } };
  const games = [...new Set(club.teams.map((t) => getGame(t.game).name))].join(", ");
  return {
    title: `${club.name} · Numori`,
    description: `${club.name} : ${club.teams.length} équipe${club.teams.length > 1 ? "s" : ""}${games ? ` (${games})` : ""}, prochains matchs et derniers résultats.`,
  };
}

/** Page publique d'un club, activée par son propriétaire depuis Accès */
export default function Page({ params }: PageProps<"/club/[slug]">) {
  return (
    <Suspense>
      <Club params={params} />
    </Suspense>
  );
}

async function Club({ params }: { params: PageProps<"/club/[slug]">["params"] }) {
  await connection();
  const club = clubPage((await params).slug);
  if (!club) notFound();
  return (
    <>
      <header className="border-b border-line px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Logo href="/" />
          <Link href="/" className="text-xs text-muted hover:text-foreground">
            Gérer son club avec Numori
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-10 p-4 sm:p-6">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{club.name}</h1>
          <p className="mt-1 text-sm text-gray-400">
            {club.teams.length} équipe{club.teams.length > 1 ? "s" : ""} · {[...new Set(club.teams.map((t) => getGame(t.game).name))].join(", ")}
          </p>
        </div>

        <section>
          <h2 className="mb-3 font-semibold">Équipes</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {club.teams.map((t) => (
              <div key={t.id} className="card flex gap-3 p-4">
                <span className="w-1 shrink-0 rounded-sm" style={{ background: t.color }} aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{t.name}</span>
                    <GameBadge game={getGame(t.game)} className="ml-auto" />
                  </div>
                  {t.players && t.players.length > 0 && (
                    <ul className="mt-2 space-y-0.5 text-sm">
                      {t.players.map((p) => (
                        <li key={p.name} className="flex gap-2">
                          <span className={p.sub ? "text-gray-400" : ""}>{p.name}</span>
                          <span className="ml-auto text-xs text-muted">{p.sub ? "remplaçant" : p.role}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-8 lg:grid-cols-2">
          <EventList title="Prochains matchs" items={club.upcoming} empty="Pas de match officiel prévu pour le moment." />
          <EventList title="Derniers résultats" items={club.results} empty="Pas encore de résultat publié." />
        </div>
      </main>
      <footer className="border-t border-line px-4 py-4 text-center text-xs text-muted sm:px-6">
        Planning, dispos et résultats gérés avec{" "}
        <Link href="/" className="text-gray-300 hover:text-white">
          Numori
        </Link>
      </footer>
    </>
  );
}

function EventList({ title, items, empty }: { title: string; items: ClubPage["upcoming"]; empty: string }) {
  return (
    <section>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {items.length ? (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {items.map((e) => (
            <li key={e.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
              {e.result ? (
                <span className="w-12 shrink-0 font-mono tabular-nums">
                  <span className="mr-1.5 text-xs font-bold" style={{ color: OUTCOME[e.result.outcome].color }}>
                    {OUTCOME[e.result.outcome].letter}
                  </span>
                  {e.result.scoreUs}-{e.result.scoreThem}
                </span>
              ) : (
                <span className="w-24 shrink-0">
                  <span className="block text-gray-300">{day(e.start_at)}</span>
                  <span className="font-mono text-xs text-muted">{time(e.start_at)}</span>
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate">
                  <span style={{ color: e.team.color }}>{e.team.name}</span>
                  {e.opponent ? <span className="text-gray-400"> contre {e.opponent}</span> : null}
                </span>
                <span className="block truncate text-xs text-muted">
                  {EVENT_TYPE_INFO[e.type].label} · {e.title}
                  {e.result ? ` · ${day(e.start_at)}` : ""}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed border-line p-4 text-sm text-gray-500">{empty}</p>
      )}
    </section>
  );
}
