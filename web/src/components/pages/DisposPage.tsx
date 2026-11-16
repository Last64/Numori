"use client";

import { ChevronLeft, ChevronRight, Link2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import EventModal from "@/components/EventModal";
import { GameBadge } from "@/components/GameSelect";
import SlotGrid, { type CellChange } from "@/components/heatmap/SlotGrid";
import type { WeekEvent } from "@/components/heatmap/SlotSuggestions";
import TeamHeatmap from "@/components/heatmap/TeamHeatmap";
import GameTheme from "@/components/GameTheme";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import type { EventType } from "@/lib/constants";
import type { Player } from "@/lib/db";
import { gameOfTeam } from "@/lib/games";
import { shiftWeek, slotKey, slotStart, weekStartOf, type Slot, type SlotStatus } from "@/lib/heatmap";
import type { TeamWithPlayers } from "@/lib/queries";

type Grid = { week: string; required: number; players: Player[]; slots: Slot[]; events: WeekEvent[] };

const fmtWeek = (week: string) => {
  const from = new Date(`${week}T00:00`);
  const to = new Date(from);
  to.setDate(to.getDate() + 6);
  const f = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  return `${f(from)} - ${f(to)}`;
};

/** Grille hebdomadaire : vue consolidée pour le staff, et saisie des dispos joueur par joueur */
export default function DisposPage({ initialTeams = null, initialGrid = null }: { initialTeams?: TeamWithPlayers[] | null; initialGrid?: Grid | null }) {
  const toast = useToast();
  const [teams, setTeams] = useState<TeamWithPlayers[]>(initialTeams ?? []);
  const [teamId, setTeamId] = useState<number | undefined>(initialTeams?.[0]?.id);
  const [week, setWeek] = useState(() => weekStartOf(new Date()));
  // la grille calculée par le serveur (heure UTC) ne sert que si elle tombe sur la même semaine que le navigateur
  const [grid, setGrid] = useState<Grid | null>(() => (initialGrid && initialGrid.week === weekStartOf(new Date()) ? initialGrid : null));
  /** grille déjà là pour (équipe, semaine) : pas besoin de la redemander au premier affichage */
  const preloaded = useRef(grid && initialTeams?.[0] ? `${initialTeams[0].id}:${grid.week}` : null);
  const [mode, setMode] = useState<"team" | "player">("team");
  const [playerId, setPlayerId] = useState<number>();
  const [error, setError] = useState<string | null>(null);
  const [schedule, setSchedule] = useState<{ start: Date; end: Date; type: EventType } | null>(null);

  useEffect(() => {
    if (initialTeams) return;
    api<TeamWithPlayers[]>("/api/teams")
      .then((t) => {
        setTeams(t);
        setTeamId((id) => id ?? t[0]?.id);
      })
      .catch((err) => setError((err as Error).message));
  }, [initialTeams]);

  const load = useCallback(async () => {
    if (!teamId) return;
    try {
      setGrid(await api<Grid>(`/api/slots?teamId=${teamId}&week=${week}`));
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [teamId, week]);
  useEffect(() => {
    if (!teamId) return;
    if (`${teamId}:${week}` === preloaded.current) {
      preloaded.current = null;
      return;
    }
    api<Grid>(`/api/slots?teamId=${teamId}&week=${week}`)
      .then((g) => {
        setGrid(g);
        setError(null);
      })
      .catch((err) => setError((err as Error).message));
  }, [teamId, week]);

  const team = teams.find((t) => t.id === teamId);
  const player = grid?.players.find((p) => p.id === playerId) ?? grid?.players[0];
  const thisWeek = weekStartOf(new Date());
  const todayIndex = week === thisWeek ? (new Date().getDay() + 6) % 7 : undefined;
  const playerCells = useMemo(
    () => new Map((grid?.slots ?? []).filter((s) => s.player_id === player?.id).map((s) => [slotKey(s.day, s.slot), s.status as SlotStatus])),
    [grid, player],
  );

  // mise à jour immédiate à l'écran, puis enregistrement ; en cas d'erreur on recharge
  async function paint(changes: CellChange[]) {
    if (!grid || !player) return;
    const rest = grid.slots.filter((s) => !(s.player_id === player.id && changes.some((c) => c.day === s.day && c.slot === s.slot)));
    const added = changes.filter((c) => c.status).map((c) => ({ player_id: player.id, day: c.day, slot: c.slot, status: c.status! }));
    setGrid({ ...grid, slots: [...rest, ...added] });
    try {
      await api("/api/slots", { method: "PUT", json: { playerId: player.id, week, cells: changes } });
    } catch (err) {
      toast(`Non enregistré : ${(err as Error).message}`, "error");
      load();
    }
  }

  async function copyPrevious() {
    if (!player) return;
    try {
      const { changed } = await api<{ changed: number }>("/api/slots", { method: "PUT", json: { playerId: player.id, week, copyPrevious: true } });
      toast(changed ? `${changed} créneau(x) repris de la semaine précédente` : "Rien à reprendre de la semaine précédente", changed ? "success" : "info");
      load();
    } catch (err) {
      toast((err as Error).message, "error");
    }
  }

  /** le lien d'équipe : chaque joueur y choisit son pseudo et remplit lui-même ses dispos */
  async function copyLink() {
    if (!teamId) return;
    try {
      const { url } = await api<{ url: string }>(`/api/teams/${teamId}/join-link`);
      await navigator.clipboard.writeText(url);
      toast("Lien d'équipe copié : poste-le dans le salon de l'équipe");
    } catch (err) {
      toast((err as Error).message, "error");
    }
  }

  return (
    <>
      <GameTheme game={teams.find((t) => t.id === teamId) ? gameOfTeam(teams.find((t) => t.id === teamId)!.game).id : null} />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold">Dispos de la semaine</h1>
            <p className="text-sm text-gray-400">De 18:00 à minuit, par créneaux de 30 min. En vert : toute la lineup est dispo.</p>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <button className="btn-ghost" onClick={() => setWeek(shiftWeek(week, -1))} aria-label="Semaine précédente">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button className="btn-ghost min-w-40" onClick={() => setWeek(thisWeek)} title="Revenir à cette semaine">
              {fmtWeek(week)}
            </button>
            <button className="btn-ghost" onClick={() => setWeek(shiftWeek(week, 1))} aria-label="Semaine suivante">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {error && <p className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        {!teams.length && !error && (
          <p className="card p-8 text-center text-gray-400">
            Crée d&apos;abord une équipe dans l&apos;onglet <a href="/equipes" className="text-accent underline">Équipes</a>.
          </p>
        )}

        {teams.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {teams.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setTeamId(t.id);
                  setPlayerId(undefined);
                }}
                className={`flex items-center gap-2 rounded-md border px-3 py-1 text-sm transition ${t.id === teamId ? "border-line-strong bg-raised" : "border-line text-gray-400 hover:text-white"}`}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} />
                {t.name}
                <GameBadge game={gameOfTeam(t.game)} />
              </button>
            ))}
            <div className="ml-auto flex rounded-lg border border-line bg-surface p-1">
              {(
                [
                  ["team", "Vue équipe"],
                  ["player", "Remplir pour un joueur"],
                ] as const
              ).map(([m, label]) => (
                <button key={m} onClick={() => setMode(m)} className={`rounded-md px-3 py-1.5 text-sm transition ${mode === m ? "bg-accent font-semibold text-ink" : "text-gray-400 hover:text-white"}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {grid && team && !grid.players.length && (
          <p className="card p-8 text-center text-gray-400">
            Ajoute des joueurs à {team.name} dans l&apos;onglet <a href="/equipes" className="text-accent underline">Équipes</a>.
          </p>
        )}

        {grid && team && grid.players.length > 0 && mode === "team" && (
          <div className="card p-4 sm:p-5">
            <TeamHeatmap
              week={grid.week}
              events={grid.events}
              slots={grid.slots}
              players={grid.players}
              required={grid.required}
              todayIndex={todayIndex}
              onSchedule={(day, from, to, type = "SCRIM") => setSchedule({ start: slotStart(grid.week, day, from), end: slotStart(grid.week, day, to), type })}
            />
          </div>
        )}

        {grid && team && player && mode === "player" && (
          <div className="card space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              {grid.players.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPlayerId(p.id)}
                  className={`rounded-md border px-3 py-1 text-sm transition ${p.id === player.id ? "border-accent/70 bg-accent/10 text-white" : "border-line text-gray-400 hover:text-white"}`}
                >
                  {p.name}
                  {p.is_sub === 1 && <span className="ml-1 text-[10px] font-bold text-violet">SUB</span>}
                </button>
              ))}
              <div className="ml-auto flex gap-2">
                <button className="btn-ghost py-1.5" onClick={copyPrevious}>
                  Reprendre la semaine dernière
                </button>
                <button className="btn-ghost py-1.5" onClick={copyLink} title="Le lien à poster dans le salon : chaque joueur remplit lui-même ses dispos">
                  <Link2 className="h-4 w-4" aria-hidden /> Lien d&apos;équipe
                </button>
              </div>
            </div>
            <SlotGrid key={`${player.id}-${week}`} value={playerCells} onPaint={paint} todayIndex={todayIndex} />
          </div>
        )}
      </main>

      {schedule && team && (
        <EventModal
          teams={teams}
          defaultStart={schedule.start}
          defaultEnd={schedule.end}
          defaultType={schedule.type}
          defaultTeamId={team.id}
          defaultGameId={gameOfTeam(team.game).id}
          onClose={() => setSchedule(null)}
          onSaved={() => {
            setSchedule(null);
            toast("Ajouté au planning");
            load();
          }}
        />
      )}
    </>
  );
}
