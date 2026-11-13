import type { GameConfig } from "@/lib/games";
import { mvpValue, type PlayerTotal } from "@/lib/models";

/**
 * Tableau des stats par joueur, trié par la stat MVP du jeu (ACS en Valorant, ADR en CS2…).
 * La meilleure valeur de chaque colonne est mise en avant ; pour les morts, c'est la plus basse.
 */
export default function PlayerStatsTable({
  game,
  rows,
  playerName,
  mvp,
}: {
  game: GameConfig;
  rows: PlayerTotal[];
  playerName: (id: number) => string;
  /** MVP de la map affichée ; sur tout le match, le premier du classement */
  mvp?: number | null;
}) {
  const sorted = [...rows].sort((a, b) => mvpValue(game, b.stats) - mvpValue(game, a.stats));
  const best = (key: string) => {
    const values = rows.map((r) => r.stats[key]).filter((v): v is number => v !== undefined);
    if (!values.length) return null;
    return key === "d" ? Math.min(...values) : Math.max(...values);
  };
  const star = mvp === undefined ? sorted[0]?.player_id : mvp;
  const showKda = rows.some((r) => r.kda !== null);
  const multi = rows.some((r) => r.maps > 1);

  if (!rows.length) return <p className="text-sm text-gray-500">Pas de stats pour cette map.</p>;
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
      <table className="w-full min-w-max text-sm">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-wider text-gray-500">
            <th className="py-2 pr-3 font-semibold">Joueur</th>
            {game.pick && <th className="py-2 pr-3 font-semibold">{game.pick.label}</th>}
            {game.stats.map((f) => (
              <th key={f.key} className="px-2 py-2 text-right font-semibold" title={`${f.label}${multi ? (f.total === "sum" ? " (total)" : " (moyenne)") : ""}`}>
                {f.short}
              </th>
            ))}
            {showKda && (
              <th className="px-2 py-2 text-right font-semibold" title="(Kills + Assists) / Morts">
                KDA
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {sorted.map((r) => (
            <tr key={r.player_id} className={r.player_id === star ? "bg-accent/[0.06]" : ""}>
              <td className="whitespace-nowrap py-2.5 pr-3 font-medium">
                {r.player_id === star && <span className="mr-1.5 rounded bg-accent px-1 text-[9px] font-bold text-ink">MVP</span>}
                {playerName(r.player_id)}
              </td>
              {game.pick && <td className="whitespace-nowrap py-2.5 pr-3 text-gray-300">{r.picks.join(", ") || "—"}</td>}
              {game.stats.map((f) => {
                const v = r.stats[f.key];
                const top = v !== undefined && v === best(f.key) && rows.length > 1;
                return (
                  <td key={f.key} className={`px-2 py-2.5 text-right tabular-nums ${top ? "font-bold text-accent" : "text-gray-200"}`}>
                    {v === undefined ? "—" : f.kind === "pct" ? `${v}%` : v}
                  </td>
                );
              })}
              {showKda && <td className="px-2 py-2.5 text-right tabular-nums text-gray-300">{r.kda?.toFixed(2) ?? "—"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
