"use client";

import { useId, useState } from "react";
import ScoreboardReader from "@/components/ScoreboardReader";
import type { Player } from "@/lib/db";
import type { GameConfig } from "@/lib/games";
import { mapMvp, type MapResult, type PlayerLine } from "@/lib/models";

/**
 * Saisie rapide des stats par joueur, map par map : une ligne par joueur, une colonne par stat du jeu.
 * Pensé pour le clavier : Tab passe à la case suivante, les cases sont numériques.
 */
export default function StatsSheet({
  game,
  players,
  maps,
  onChange,
  eventId,
}: {
  game: GameConfig;
  players: Player[];
  maps: MapResult[];
  onChange: (maps: MapResult[]) => void;
  /** pour la lecture IA d'une capture (événement déjà enregistré) */
  eventId?: number;
}) {
  const [active, setActive] = useState(0);
  // remplaçants ajoutés à la main sur une map, avant d'avoir saisi leurs stats
  const [addedSubs, setAddedSubs] = useState<number[]>([]);
  const listId = useId();
  const i = Math.min(active, maps.length - 1);
  if (!maps.length) return <p className="text-xs text-gray-500">Ajoute d&apos;abord une map ou une game ci-dessus pour saisir les stats des joueurs.</p>;

  const map = maps[i];
  const lines = map.players ?? [];
  // les titulaires ; un remplaçant n'apparaît que s'il a des stats sur cette map ou qu'on l'ajoute
  const withStats = lines.map((l) => l.player_id);
  const shown = (id: number) => withStats.includes(id) || addedSubs.includes(id);
  const rows = players.filter((p) => !p.is_sub || shown(p.id));
  const hiddenSubs = players.filter((p) => p.is_sub && !shown(p.id));
  const mvp = mapMvp(game, map);

  const setMap = (patch: Partial<MapResult>) => onChange(maps.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const lineOf = (id: number): PlayerLine => lines.find((l) => l.player_id === id) ?? { player_id: id, stats: {} };
  const setLine = (id: number, next: PlayerLine) => {
    const others = lines.filter((l) => l.player_id !== id);
    const empty = !next.pick && !Object.keys(next.stats).length;
    setMap({ players: empty ? others : [...others, next] });
  };
  const setStat = (id: number, key: string, raw: string) => {
    const line = lineOf(id);
    const stats = { ...line.stats };
    const v = Number(raw.replace(",", "."));
    if (raw.trim() === "" || !Number.isFinite(v) || v < 0) delete stats[key];
    else stats[key] = Math.round(v);
    setLine(id, { ...line, stats });
  };
  // reprend la map d'avant : mêmes remplaçants et mêmes agents/champions, stats vides
  const copyLineup = () => {
    const prev = maps[i - 1]?.players ?? [];
    setAddedSubs([...new Set([...addedSubs, ...prev.map((p) => p.player_id)])]);
    setMap({ players: prev.filter((p) => p.pick).map((p) => ({ player_id: p.player_id, pick: p.pick, stats: {} })) });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1">
        {maps.map((m, j) => (
          <button
            key={j}
            type="button"
            onClick={() => setActive(j)}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${j === i ? "bg-accent text-ink" : "border border-line text-gray-400 hover:text-white"}`}
          >
            {m.map || `Game ${j + 1}`}
            {(m.players?.length ?? 0) > 0 && <span className="ml-1 opacity-60">(stats)</span>}
          </button>
        ))}
        {i > 0 && !lines.length && (maps[i - 1].players?.length ?? 0) > 0 && (
          <button type="button" onClick={copyLineup} className="ml-auto text-xs text-accent hover:underline">
            {game.pick ? `Mêmes joueurs et ${game.pick.label.toLowerCase()}s` : "Mêmes joueurs"} que la map précédente
          </button>
        )}
      </div>

      {eventId && (
        <ScoreboardReader
          eventId={eventId}
          players={players}
          onApply={(r) => {
            // les lignes lues remplacent celles des mêmes joueurs ; le nom de map générique est remplacé
            const others = lines.filter((l) => !r.rows.some((x) => x.playerId === l.player_id));
            const generic = !map.map || /^game \d+$/i.test(map.map);
            setAddedSubs([...new Set([...addedSubs, ...r.rows.map((x) => x.playerId)])]);
            setMap({
              ...(generic && r.map ? { map: r.map } : {}),
              ...(r.us !== null ? { us: r.us } : {}),
              ...(r.them !== null ? { them: r.them } : {}),
              players: [...others, ...r.rows.map((x) => ({ player_id: x.playerId, ...(x.pick ? { pick: x.pick } : {}), stats: x.stats }))],
            });
          }}
        />
      )}

      <div className="-mx-3 overflow-x-auto px-3">
        <table className="w-full min-w-max border-separate border-spacing-y-1 text-sm">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wider text-gray-500">
              <th className="pr-2 font-semibold">Joueur</th>
              {game.pick && <th className="px-1 font-semibold">{game.pick.label}</th>}
              {game.stats.map((f) => (
                <th key={f.key} className="px-1 text-center font-semibold" title={f.label}>
                  {f.short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const line = lineOf(p.id);
              return (
                <tr key={p.id}>
                  <td className="whitespace-nowrap pr-2">
                    <span className="font-medium">{p.name}</span>
                    {mvp === p.id && <span className="ml-1 rounded bg-accent px-1 text-[9px] font-bold text-ink">MVP</span>}
                    {p.is_sub === 1 && <span className="ml-1 text-[9px] font-bold text-violet">SUB</span>}
                  </td>
                  {game.pick && (
                    <td className="px-1">
                      <input
                        className="input w-28 px-2 py-1"
                        list={game.pick.options.length ? listId : undefined}
                        value={line.pick ?? ""}
                        aria-label={`${game.pick.label} de ${p.name}`}
                        onChange={(e) => setLine(p.id, { ...line, pick: e.target.value || undefined })}
                      />
                    </td>
                  )}
                  {game.stats.map((f) => (
                    <td key={f.key} className="px-1">
                      <input
                        className="input w-14 px-1 py-1 text-center tabular-nums"
                        inputMode="numeric"
                        value={line.stats[f.key] ?? ""}
                        aria-label={`${f.label} de ${p.name}`}
                        onChange={(e) => setStat(p.id, f.key, e.target.value)}
                      />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {game.pick?.options.length ? (
        <datalist id={listId}>
          {game.pick.options.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
      ) : null}
      {hiddenSubs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
          Un remplaçant a joué :
          {hiddenSubs.map((p) => (
            <button key={p.id} type="button" className="rounded border border-line px-1.5 py-0.5 hover:text-white" onClick={() => setAddedSubs([...addedSubs, p.id])}>
              + {p.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
