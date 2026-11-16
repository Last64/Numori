"use client";

import { useEffect, useRef, useState } from "react";
import { GameBadge } from "@/components/GameSelect";
import GameTheme from "@/components/GameTheme";
import { ResultBadge } from "@/components/ScrimLog";
import { api } from "@/lib/api";
import { gameOfTeam, getGame } from "@/lib/games";
import { EVENT_TYPE_INFO } from "@/lib/labels";
import type { TeamWithPlayers } from "@/lib/queries";
import type { TeamStats, WinRow } from "@/lib/stats";

const PERIODS = [30, 90, 180, 365];
const pct = (v: number | null) => (v === null ? "—" : `${v} %`);
const rateColor = (v: number | null) => (v === null ? "#64748b" : v >= 60 ? "#4f9e72" : v >= 45 ? "#cf9440" : "#d0595f");

/** Tableau de bord : résultats de l'équipe et assiduité des joueurs */
export default function StatsPage({ initialTeams = null, initialStats = null }: { initialTeams?: TeamWithPlayers[] | null; initialStats?: TeamStats | null }) {
  const [teams, setTeams] = useState<TeamWithPlayers[]>(initialTeams ?? []);
  const [teamId, setTeamId] = useState<number | undefined>(initialTeams?.[0]?.id);
  const [days, setDays] = useState(90);
  const [stats, setStats] = useState<TeamStats | null>(initialStats);
  const [error, setError] = useState<string | null>(null);
  /** stats de la première équipe sur 90 jours, arrivées avec la page : pas besoin de les redemander au premier affichage */
  const preloaded = useRef(initialStats && initialTeams?.[0] ? `${initialTeams[0].id}:90` : null);

  useEffect(() => {
    if (initialTeams) return;
    api<TeamWithPlayers[]>("/api/teams")
      .then((t) => {
        setTeams(t);
        setTeamId((id) => id ?? t[0]?.id);
      })
      .catch((err) => setError((err as Error).message));
  }, [initialTeams]);

  useEffect(() => {
    if (!teamId) return;
    if (`${teamId}:${days}` === preloaded.current) {
      preloaded.current = null;
      return;
    }
    api<TeamStats>(`/api/stats?teamId=${teamId}&days=${days}`)
      .then((s) => {
        setStats(s);
        setError(null);
      })
      .catch((err) => setError((err as Error).message));
  }, [teamId, days]);

  const game = stats ? getGame(stats.team.game) : null;
  const avgPresence = stats ? mean(stats.players.map((p) => p.presenceRate)) : null;
  const unforeseen = stats?.players.reduce((s, p) => s + p.unforeseen, 0) ?? 0;

  return (
    <>
      <GameTheme game={teams.find((t) => t.id === teamId) ? gameOfTeam(teams.find((t) => t.id === teamId)!.game).id : null} />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold">Performance & assiduité</h1>
            <p className="text-sm text-gray-400">Calculé à partir des comptes-rendus et des présences notées après chaque événement.</p>
          </div>
          <select className="input ml-auto w-auto" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Période">
            {PERIODS.map((d) => (
              <option key={d} value={d}>
                {d} derniers jours
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          {teams.map((t) => (
            <button
              key={t.id}
              onClick={() => setTeamId(t.id)}
              className={`flex items-center gap-2 rounded-md border px-3 py-1 text-sm transition ${t.id === teamId ? "border-line-strong bg-raised" : "border-line text-gray-400 hover:text-white"}`}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} />
              {t.name}
              <GameBadge game={gameOfTeam(t.game)} />
            </button>
          ))}
        </div>

        {error && <p className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        {!teams.length && !error && (
          <p className="card p-8 text-center text-gray-400">
            Crée d&apos;abord une équipe dans l&apos;onglet <a href="/equipes" className="text-accent underline">Équipes</a>.
          </p>
        )}

        {stats && game && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi label="Winrate" value={pct(stats.totals.winrate)} color={rateColor(stats.totals.winrate)} sub={`${stats.totals.won}V · ${stats.totals.lost}D · ${stats.totals.draw}N`} />
              <Kpi label="Matchs & scrims notés" value={String(stats.totals.matches)} sub={`sur ${stats.pastEvents} événements passés`} />
              <Kpi label="Présence moyenne" value={pct(avgPresence)} color={rateColor(avgPresence)} sub={`${stats.withAttendance} événement(s) avec présence notée`} />
              <Kpi label="Absences imprévues" value={String(unforeseen)} color={unforeseen ? "#d0595f" : "#4f9e72"} sub="prévenu moins de 2 h avant, ou pas du tout" />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title={game.maps.length ? "Winrate par map" : "Winrate par game"}>
                <Bars rows={stats.maps} empty="Ajoute les maps jouées dans le compte-rendu de tes scrims pour voir ce tableau." />
              </Panel>
              <Panel title={game.sides.length ? `Par side (${game.sides.join(" / ")})` : "Par side"}>
                {game.sides.length ? (
                  <Bars rows={stats.sides} empty="Indique le side de départ de chaque map dans le compte-rendu." />
                ) : (
                  <p className="text-sm text-gray-500">Pas de side dans ce jeu.</p>
                )}
              </Panel>
            </div>

            <Panel title="Performances des joueurs">
              {!stats.players.some((p) => p.perf) ? (
                <p className="text-sm text-gray-500">Remplis les stats des joueurs dans le compte-rendu des matchs (onglet Suivi) pour voir ce tableau.</p>
              ) : (
                <div className="-mx-4 overflow-x-auto px-4">
                  <table className="w-full min-w-[32rem] text-sm">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wide text-gray-500">
                        <th className="pb-2 font-semibold">Joueur</th>
                        <th className="pb-2 text-right font-semibold">Maps</th>
                        {game.pick && <th className="pb-2 pl-3 font-semibold">{game.pick.label} favori</th>}
                        <th className="pb-2 text-right font-semibold">KDA</th>
                        <th className="pb-2 text-right font-semibold">{stats.players.find((p) => p.perf?.main)?.perf?.main?.label ?? "Stat clé"} moy.</th>
                        <th className="pb-2 text-right font-semibold">MVP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {[...stats.players]
                        .filter((p) => p.perf)
                        .sort((a, b) => (b.perf!.main?.value ?? 0) - (a.perf!.main?.value ?? 0))
                        .map((p) => (
                          <tr key={p.id}>
                            <td className="py-2.5 pr-3 font-medium">{p.name}</td>
                            <td className="py-2.5 text-right tabular-nums text-gray-300">{p.perf!.maps}</td>
                            {game.pick && <td className="py-2.5 pl-3 text-gray-300">{p.perf!.topPick ?? "—"}</td>}
                            <td className="py-2.5 text-right tabular-nums">{p.perf!.kda?.toFixed(2) ?? "—"}</td>
                            <td className="py-2.5 text-right font-semibold tabular-nums text-accent">{p.perf!.main?.value ?? "—"}</td>
                            <td className="py-2.5 text-right tabular-nums">{p.perf!.mvps ? `${p.perf!.mvps}` : "—"}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <Panel title="Assiduité des joueurs">
              {!stats.players.length ? (
                <p className="text-sm text-gray-500">Aucun joueur dans cette équipe.</p>
              ) : (
                <div className="-mx-4 overflow-x-auto px-4">
                  <table className="w-full min-w-[36rem] text-sm">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wide text-gray-500">
                        <th className="pb-2 font-semibold">Joueur</th>
                        <th className="pb-2 font-semibold">Présence</th>
                        <th className="pb-2 font-semibold">Ponctualité</th>
                        <th className="pb-2 font-semibold">Réponses aux dispos</th>
                        <th className="pb-2 font-semibold">Absences</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {stats.players.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2.5 pr-3">
                            <span className="font-medium">{p.name}</span>
                            {p.is_sub === 1 && <span className="ml-1.5 text-[10px] font-bold text-violet">SUB</span>}
                            {p.role && <span className="ml-1.5 text-xs text-gray-500">{p.role}</span>}
                          </td>
                          <td className="py-2.5 pr-3">
                            <Meter value={p.presenceRate} title={`${p.present + p.late} présent(s) sur ${p.checked} noté(s)`} />
                          </td>
                          <td className="py-2.5 pr-3">
                            <Meter value={p.punctuality} title={`${p.present} à l'heure, ${p.late} en retard`} />
                          </td>
                          <td className="py-2.5 pr-3 text-gray-300">
                            {pct(p.responseRate)} <span className="text-xs text-gray-500">({p.responded}/{p.events})</span>
                          </td>
                          <td className="py-2.5">
                            <span className="rounded bg-raised px-1.5 py-0.5 text-xs" title="Prévenues plus de 2 h avant">
                              {p.justified} justifiée{p.justified > 1 ? "s" : ""}
                            </span>{" "}
                            <span className={`rounded px-1.5 py-0.5 text-xs ${p.unforeseen ? "bg-red-500/15 text-red-300" : "bg-raised text-gray-400"}`}>
                              ! {p.unforeseen} imprévue{p.unforeseen > 1 ? "s" : ""}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-3 text-xs text-gray-500">
                Présence et ponctualité viennent de la « Présence réelle » notée dans l&apos;onglet Suivi de chaque événement terminé. Sans présence notée, seules les dispos déclarées comptent.
              </p>
            </Panel>

            <Panel title="Derniers résultats">
              {!stats.recent.length ? (
                <p className="text-sm text-gray-500">Aucun compte-rendu sur la période. Remplis-le dans l&apos;onglet Suivi d&apos;un scrim terminé.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {stats.recent.map((r) => (
                    <li key={r.id}>
                      <a href={`/matchs/${r.id}`} className="flex items-center gap-3 py-2 text-sm hover:text-accent">
                        <ResultBadge result={r.result} />
                        <span className="min-w-0 flex-1 truncate">{r.title}</span>
                        <span className="hidden text-xs text-gray-500 sm:inline">{r.result.maps.map((m) => `${m.map} ${m.us}-${m.them}`).join(" · ")}</span>
                        <span className="shrink-0 text-xs" style={{ color: EVENT_TYPE_INFO[r.type].color }}>
                          {new Date(r.start_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </>
        )}
      </main>
    </>
  );
}

function mean(values: (number | null)[]) {
  const v = values.filter((x): x is number => x !== null);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
}

function Kpi({ label, value, sub, color = "white" }: { label: string; value: string; sub: string; color?: string }) {
  return (
    <div className="card p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">{label}</div>
      <div className="mt-1 font-display text-3xl font-semibold" style={{ color }}>
        {value}
      </div>
      <div className="mt-0.5 text-xs text-gray-500">{sub}</div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-4">
      <h2 className="mb-3 font-display text-sm font-semibold text-gray-300">{title}</h2>
      {children}
    </section>
  );
}

function Bars({ rows, empty }: { rows: WinRow[]; empty: string }) {
  if (!rows.length) return <p className="text-sm text-gray-500">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-3 text-sm">
          <span className="truncate font-medium">{r.key}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-raised">
            <span className="block h-full rounded-full" style={{ width: `${r.winrate ?? 0}%`, background: rateColor(r.winrate) }} />
          </span>
          <span className="text-right tabular-nums">
            <span className="font-semibold" style={{ color: rateColor(r.winrate) }}>
              {pct(r.winrate)}
            </span>
            <span className="block text-[11px] text-gray-500">
              {r.won}V-{r.lost}D · {r.played}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Meter({ value, title }: { value: number | null; title: string }) {
  return (
    <span className="flex items-center gap-2" title={title}>
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-raised">
        <span className="block h-full rounded-full" style={{ width: `${value ?? 0}%`, background: rateColor(value) }} />
      </span>
      <span className="tabular-nums" style={{ color: rateColor(value) }}>
        {pct(value)}
      </span>
    </span>
  );
}
