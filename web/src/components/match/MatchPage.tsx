"use client";

import BrandLoader from "@/components/BrandLoader";
import { Ban, ChartColumn, Compass, Pencil, Play, Target, Zap } from "lucide-react";
import { EventTypeIcon } from "@/components/icons";
import { useCallback, useEffect, useState } from "react";
import EventModal from "@/components/EventModal";
import { GameBadge } from "@/components/GameSelect";
import GameTheme from "@/components/GameTheme";
import LinkedBoards from "@/components/board/LinkedBoards";
import { isBoardGame } from "@/lib/boardModel";
import HeadToHead from "@/components/match/HeadToHead";
import PlayerStatsTable from "@/components/match/PlayerStatsTable";
import RosterMeter from "@/components/RosterMeter";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import { COMPETITIVE_TYPES, type EventType } from "@/lib/constants";
import { fieldsFor, getGame } from "@/lib/games";
import { EVENT_TYPE_INFO } from "@/lib/labels";
import { mapMvp, matchTotals, rosterStatus } from "@/lib/models";
import type { EventWithDetails, HeadToHead as HeadToHeadData, TeamWithPlayers } from "@/lib/queries";
import { formatTimestamp, vodLink } from "@/lib/strat";

const OUTCOME = {
  W: { label: "Victoire", color: "#4f9e72" },
  L: { label: "Défaite", color: "#d0595f" },
  D: { label: "Égalité", color: "#94a3b8" },
} as const;

/** Délai avant le prochain coup d'œil au serveur : les stats saisies ailleurs apparaissent sans recharger */
const REFRESH_MS = 30_000;

function countdown(ms: number) {
  const min = Math.round(ms / 60_000);
  if (min < 60) return `dans ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `dans ${h} h ${String(min % 60).padStart(2, "0")}`;
  return `dans ${Math.round(h / 24)} jours`;
}

type ImportInfo = { configured: boolean; lastAttempt: { at: string; ok: boolean; message: string | null } | null };
export type MatchInitial = { event: EventWithDetails; teams: TeamWithPlayers[]; importInfo: ImportInfo | null; history: HeadToHeadData | null };

export default function MatchPage({ id, initial = null }: { id: number; initial?: MatchInitial | null }) {
  const toast = useToast();
  const [event, setEvent] = useState<EventWithDetails | null>(initial?.event ?? null);
  const [teams, setTeams] = useState<TeamWithPlayers[]>(initial?.teams ?? []);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [editing, setEditing] = useState<null | "infos" | "suivi">(null);
  const [mapIndex, setMapIndex] = useState<number | "all">("all");
  const [importInfo, setImportInfo] = useState<ImportInfo | null>(initial?.importInfo ?? null);
  const [importing, setImporting] = useState(false);
  const [history, setHistory] = useState<HeadToHeadData | null>(initial?.history ?? null);

  const load = useCallback(
    () =>
      Promise.all([
        api<EventWithDetails>(`/api/events/${id}`),
        api<TeamWithPlayers[]>("/api/teams"),
        api<ImportInfo>(`/api/events/${id}/import`).catch(() => null),
        api<HeadToHeadData | null>(`/api/events/${id}/history`).catch(() => null),
      ]).then(([e, t, imp, h]) => {
        setEvent(e);
        setTeams(t);
        setImportInfo(imp);
        setHistory(h);
        setError(null);
      }),
    [id],
  );

  useEffect(() => {
    // déjà là si la page est arrivée avec ses données : on ne recharge qu'au rafraîchissement suivant
    if (!initial) load().catch((err) => setError((err as Error).message));
    // horloge (début, fin du match) et rafraîchissement des stats
    const tick = setInterval(() => setNow(Date.now()), 15_000);
    const refresh = setInterval(() => load().catch(() => {}), REFRESH_MS);
    return () => {
      clearInterval(tick);
      clearInterval(refresh);
    };
  }, [load, initial]);

  async function runImport() {
    setImporting(true);
    try {
      const { matches } = await api<{ matches: number }>(`/api/events/${id}/import`, { method: "POST" });
      await load();
      toast(`${matches} partie${matches > 1 ? "s" : ""} importée${matches > 1 ? "s" : ""} depuis Valorant`);
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setImporting(false);
    }
  }

  if (error) {
    return (
      <>
        <main className="mx-auto w-full max-w-5xl flex-1 p-6">
          <p className="card p-8 text-center text-gray-300">{error}</p>
        </main>
      </>
    );
  }
  if (!event) {
    return (
      <>
        <BrandLoader label="Chargement du match" />
      </>
    );
  }

  const game = getGame(event.game);
  const team = teams.find((t) => t.id === event.team_id);
  const info = EVENT_TYPE_INFO[event.type];
  const start = new Date(event.start_at).getTime();
  const end = new Date(event.end_at).getTime();
  const phase = now < start ? "upcoming" : now < end ? "live" : "done";
  const competitive = (COMPETITIVE_TYPES as readonly EventType[]).includes(event.type);
  const result = event.result;
  const hasStats = !!result?.maps.some((m) => m.players?.length);
  const outcome = result ? OUTCOME[result.outcome] : null;
  const roster = team && team.players.length ? rosterStatus(game, event.details, team.players, event.availability) : null;
  const playerName = (pid: number) => team?.players.find((p) => p.id === pid)?.name ?? "Ancien joueur";
  const shownMaps = result ? (mapIndex === "all" ? result.maps : [result.maps[mapIndex]].filter(Boolean)) : [];
  const details = fieldsFor(game, event.type).filter((f) => f.kind !== "secret" && event.details[f.key] !== undefined);
  const date = new Date(event.start_at);
  // import Valorant : seulement une fois le match commencé
  const canImport = event.game === "valorant" && competitive && phase !== "upcoming";
  const importButton = (label: string, primary = false) => (
    <button className={primary ? "btn-primary" : "btn-ghost"} onClick={runImport} disabled={importing}>
      <Zap className="h-4 w-4" aria-hidden /> {importing ? "Import en cours…" : label}
    </button>
  );

  return (
    <>
      <GameTheme game={event.game} />
      {importing && <BrandLoader overlay label="Import des stats Valorant" />}
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-5 p-4 sm:p-6">
        <a href="/planning" className="text-sm text-gray-400 hover:text-white">
          Retour au planning
        </a>

        {/* tableau de score */}
        <section className="card relative overflow-hidden">
          <div className="game-ribbon h-1" />
          <div className="relative space-y-5 p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <GameBadge game={game} />
              <span className="font-semibold" style={{ color: info.color }}>
                <EventTypeIcon type={event.type} /> {info.label}
              </span>
              {typeof event.details.format === "string" && <span className="rounded bg-raised px-1.5 py-0.5 font-semibold">{event.details.format}</span>}
              <span className="text-gray-400">
                {date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} ·{" "}
                {date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
              </span>
              <span className="ml-auto">
                {phase === "upcoming" && <Chip color="var(--accent)">À venir · {countdown(start - now)}</Chip>}
                {phase === "live" && (
                  <Chip color="#d0595f">
                    En cours
                  </Chip>
                )}
                {phase === "done" && (hasStats || result ? <Chip color="#94a3b8">Terminé</Chip> : <Chip color="#cf9440">Terminé · stats à saisir</Chip>)}
              </span>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
              <div className="min-w-0 text-right">
                <div className="truncate font-display text-2xl font-semibold sm:text-4xl">{event.team.name}</div>
                <div className="mt-1 inline-flex items-center gap-1.5 text-xs text-gray-400">
                  <span className="h-2 w-2 rounded-full" style={{ background: event.team.color }} /> Nous
                </div>
              </div>
              <div className="text-center">
                {result ? (
                  <>
                    <div className="font-display text-5xl font-semibold tabular-nums sm:text-7xl" style={{ color: outcome!.color }}>
                      {result.scoreUs}
                      <span className="mx-2 text-gray-600">:</span>
                      {result.scoreThem}
                    </div>
                    <div className="mt-1 text-xs font-bold uppercase tracking-[0.2em]" style={{ color: outcome!.color }}>
                      {outcome!.label}
                    </div>
                  </>
                ) : (
                  <div className="font-display text-4xl font-semibold text-gray-600 sm:text-6xl">VS</div>
                )}
              </div>
              <div className="min-w-0">
                <div className="truncate font-display text-2xl font-semibold text-gray-300 sm:text-4xl">{event.opponent || (competitive ? "Adversaire" : event.title)}</div>
                <div className="mt-1 text-xs text-gray-500">{event.opponent ? "Adversaire" : ""}</div>
              </div>
            </div>

            {phase === "done" && competitive && !hasStats && (
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-accent/40 bg-accent/[0.06] p-3">
                <span className="flex-1 text-sm">
                  {canImport && importInfo?.configured ? (
                    <>
                      Le match est terminé. Les stats Valorant s&apos;importent toutes seules dans les minutes qui suivent.
                      {importInfo.lastAttempt && !importInfo.lastAttempt.ok && (
                        <span className="mt-1 block text-xs text-gray-400">Dernier essai : {importInfo.lastAttempt.message}</span>
                      )}
                    </>
                  ) : (
                    "Le match est terminé. Saisis le score et les stats des joueurs : ils s'afficheront ici."
                  )}
                </span>
                {canImport && importInfo?.configured && importButton("Importer depuis Valorant", true)}
                <button className={canImport && importInfo?.configured ? "btn-ghost" : "btn-primary"} onClick={() => setEditing("suivi")}>
                  {canImport && importInfo?.configured ? "Saisir à la main" : "Saisir les stats"}
                </button>
              </div>
            )}
            {canImport && importInfo && !importInfo.configured && (
              <p className="text-xs text-gray-500">
                Import automatique des stats Valorant : ajoute <code className="text-gray-400">HENRIK_API_KEY</code> dans <code className="text-gray-400">web/.env.local</code> et le Riot ID des joueurs dans Équipes.
              </p>
            )}
            {(phase !== "done" || hasStats || !competitive) && (
              <div className="flex flex-wrap gap-2">
                <button className="btn-ghost" onClick={() => setEditing(phase === "done" ? "suivi" : "infos")}>
                  <Pencil className="h-4 w-4" aria-hidden /> {phase === "done" && competitive ? "Modifier le score et les stats" : "Modifier l'événement"}
                </button>
                {canImport && importInfo?.configured && hasStats && importButton("Réimporter depuis Valorant")}
                {result?.link && (
                  <a className="btn-ghost" href={result.link} target="_blank" rel="noreferrer">
                    <ChartColumn className="h-4 w-4" aria-hidden /> Tracker / VOD
                  </a>
                )}
              </div>
            )}
          </div>
        </section>

        {/* maps */}
        {result && result.maps.length > 0 && (
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {result.maps.map((m, i) => {
              const won = m.us > m.them;
              const lost = m.us < m.them;
              const mvp = mapMvp(game, m);
              const mvpLine = m.players?.find((p) => p.player_id === mvp);
              return (
                <button
                  key={i}
                  onClick={() => setMapIndex(mapIndex === i ? "all" : i)}
                  className={`card relative overflow-hidden p-4 text-left transition hover:border-line-strong ${mapIndex === i ? "ring-2 ring-accent" : ""}`}
                >
                  <div className="absolute inset-y-0 left-0 w-1" style={{ background: won ? "#4f9e72" : lost ? "#d0595f" : "#64748b" }} />
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-xl font-semibold">{m.map}</span>
                    <span className="font-display text-2xl font-semibold tabular-nums" style={{ color: won ? "#4f9e72" : lost ? "#d0595f" : undefined }}>
                      {m.us}-{m.them}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-gray-400">
                    {m.side && <span>Départ : {m.side}</span>}
                    {mvpLine && (
                      <span className="text-accent">
                        MVP : {playerName(mvpLine.player_id)}
                        {mvpLine.pick ? ` (${mvpLine.pick})` : ""}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </section>
        )}

        {/* stats des joueurs */}
        {hasStats && result && (
          <section className="card p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-semibold">Stats des joueurs</h2>
              <span className="text-xs text-gray-500">
                {mapIndex === "all" ? `Tout le match (${result.maps.length} map${result.maps.length > 1 ? "s" : ""})` : result.maps[mapIndex]?.map}
                {result.updatedAt && ` · mis à jour ${new Date(result.updatedAt).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`}
                {result.source === "henrikdev" ? " · importé depuis Valorant" : result.source && result.source !== "manual" ? ` · importé (${result.source})` : ""}
              </span>
              {mapIndex !== "all" && (
                <button className="ml-auto text-xs text-accent hover:underline" onClick={() => setMapIndex("all")}>
                  Voir tout le match
                </button>
              )}
            </div>
            {mapIndex === "all" ? (
              <PlayerStatsTable game={game} rows={matchTotals(game, result)} playerName={playerName} />
            ) : (
              shownMaps.map((m, i) => (
                <PlayerStatsTable
                  key={i}
                  game={game}
                  playerName={playerName}
                  rows={matchTotals(game, { ...result, maps: [m] })}
                  mvp={mapMvp(game, m)}
                />
              ))
            )}
          </section>
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          {/* plan de jeu et VODs */}
          {event.strat && (
            <section className="card space-y-3 p-4 sm:p-5">
              <h2 className="font-display text-lg font-semibold">Plan de jeu</h2>
              {event.strat.comps && <p className="whitespace-pre-wrap text-sm text-gray-300">{event.strat.comps}</p>}
              {event.strat.bans && <p className="flex items-center gap-1.5 text-sm text-gray-400"><Ban className="h-3.5 w-3.5" aria-hidden /> {event.strat.bans}</p>}
              {event.strat.focus.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {event.strat.focus.map((f) => (
                    <span key={f} className="rounded-md border border-accent/40 bg-accent/10 px-2.5 py-1 text-xs">
                      <Target className="inline h-3 w-3 text-accent" aria-hidden /> {f}
                    </span>
                  ))}
                </div>
              )}
              {event.strat.tools.length > 0 && (
                <div className="flex flex-wrap gap-2 text-sm">
                  {event.strat.tools.map((t) => (
                    <a key={t.url} href={t.url} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                      <Compass className="inline h-3.5 w-3.5" aria-hidden /> {t.label}
                    </a>
                  ))}
                </div>
              )}
              {event.strat.vods.length > 0 && (
                <ul className="space-y-1 text-sm">
                  {event.strat.vods.map((v, i) => (
                    <li key={i}>
                      <a href={vodLink(v)} target="_blank" rel="noreferrer" className="mr-2 rounded bg-violet/20 px-1.5 py-0.5 font-mono text-xs font-semibold text-violet">
                        <Play className="inline h-2.5 w-2.5 fill-current" aria-hidden /> {formatTimestamp(v.at)}
                      </a>
                      {v.note}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {isBoardGame(game.id) && (
            <section className="card space-y-3 p-4 sm:p-5">
              <h2 className="font-display text-lg font-semibold">Tableaux de strat</h2>
              <LinkedBoards eventId={event.id} game={game.id} plannedMaps={Array.isArray(event.details.maps) ? event.details.maps : []} editable />
            </section>
          )}

          {history && (COMPETITIVE_TYPES as readonly EventType[]).includes(event.type) && <HeadToHead data={history} />}

          {/* infos et roster */}
          <section className="card space-y-3 p-4 sm:p-5">
            <h2 className="font-display text-lg font-semibold">Infos</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              {event.location && (
                <>
                  <dt className="text-gray-500">Lieu</dt>
                  <dd>{event.location}</dd>
                </>
              )}
              {details.map((f) => {
                const v = event.details[f.key];
                return (
                  <div key={f.key} className="contents">
                    <dt className="text-gray-500">{f.label}</dt>
                    <dd className="min-w-0 break-words">
                      {f.kind === "url" ? (
                        <a href={String(v)} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                          {String(v)}
                        </a>
                      ) : v === true ? (
                        "oui"
                      ) : Array.isArray(v) ? (
                        v.join(", ")
                      ) : (
                        String(v)
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
            {roster && (
              <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
                <span className="text-sm text-gray-400">Roster</span>
                <RosterMeter roster={roster} />
              </div>
            )}
            {result && result.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 border-t border-line pt-3">
                {result.tags.map((t) => (
                  <span key={t} className="rounded-md border border-violet/50 bg-violet/15 px-2.5 py-1 text-xs">
                    {t}
                  </span>
                ))}
              </div>
            )}
            {event.notes && <p className="whitespace-pre-wrap border-t border-line pt-3 text-sm text-gray-400">{event.notes}</p>}
          </section>
        </div>
      </main>

      {editing && teams.length > 0 && (
        <EventModal
          key={editing}
          teams={teams}
          event={event}
          initialTab={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load()
              .then(() => toast("Match mis à jour"))
              .catch((err) => toast((err as Error).message, "error"));
          }}
        />
      )}
    </>
  );
}

function Chip({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold" style={{ borderColor: color, color }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
      {children}
    </span>
  );
}
