import { COMPETITIVE_TYPES } from "./constants";
import { db } from "./db";
import { gameOfTeam } from "./games";
import { mapMvp, SUB_CALL_WINDOW_MS } from "./models";
import { getTeam, listEvents } from "./queries";

/**
 * Tableau de bord d'une équipe : résultats (winrate global, par map, par side) et assiduité des joueurs.
 *
 * Assiduité, pour chaque événement passé :
 * - présence réelle notée par le staff (À l'heure / En retard / Absent) quand elle existe ;
 * - sinon la dispo déclarée.
 * Une absence est « justifiée » si le joueur a prévenu (Absent déclaré) plus de 2 h avant le début,
 * « imprévue » s'il a prévenu trop tard ou pas du tout.
 */

const ratio = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);
const sqliteDate = (s: string) => new Date(s.includes("T") ? s : s.replace(" ", "T") + "Z");

export type WinRow = { key: string; played: number; won: number; lost: number; winrate: number | null };

export function teamStats(teamId: number, ws: number, days = 90) {
  // une équipe d'un autre espace n'existe pas pour lui
  const team = getTeam(teamId, ws);
  if (!team) return null;
  const game = gameOfTeam(team.game);
  const now = new Date();
  const from = new Date(now.getTime() - days * 24 * 3600_000);
  const past = listEvents(team.workspace_id, { from: from.toISOString(), to: now.toISOString(), teamIds: [teamId] }).filter((e) => new Date(e.end_at) <= now);

  // --- résultats ---
  const played = past.filter((e) => (COMPETITIVE_TYPES as readonly string[]).includes(e.type) && e.result);
  const count = (o: string) => played.filter((e) => e.result!.outcome === o).length;
  const maps = new Map<string, WinRow>();
  const sides = new Map<string, WinRow>();
  const add = (m: Map<string, WinRow>, key: string, won: boolean, lost: boolean) => {
    const row = m.get(key) ?? { key, played: 0, won: 0, lost: 0, winrate: null };
    row.played++;
    if (won) row.won++;
    if (lost) row.lost++;
    m.set(key, row);
  };
  for (const e of played) {
    for (const m of e.result!.maps) {
      add(maps, m.map, m.us > m.them, m.us < m.them);
      if (m.side) add(sides, m.side, m.us > m.them, m.us < m.them);
    }
  }
  const finish = (m: Map<string, WinRow>) =>
    [...m.values()].map((r) => ({ ...r, winrate: ratio(r.won, r.played) })).sort((a, b) => b.played - a.played || a.key.localeCompare(b.key));

  // --- assiduité ---
  const ids = past.map((e) => e.id);
  const declared = ids.length
    ? (db()
        .prepare(`SELECT event_id, player_id, status, updated_at FROM availability WHERE event_id IN (${ids.map(() => "?").join(",")})`)
        .all(...ids) as { event_id: number; player_id: number; status: string; updated_at: string }[])
    : [];
  // performances tirées des fiches de stats, map par map
  const lines = played.flatMap((e) => e.result!.maps.map((m) => ({ m, mvp: mapMvp(game, m) })));
  const perfOf = (id: number) => {
    const mine = lines.flatMap(({ m, mvp }) => (m.players ?? []).filter((l) => l.player_id === id).map((l) => ({ l, mvp: mvp === id })));
    if (!mine.length) return null;
    const sum = (k: string) => mine.reduce((s, x) => s + (x.l.stats[k] ?? 0), 0);
    const mainField = game.stats.find((f) => f.key === game.mvp);
    const mainValues = mine.map((x) => x.l.stats[game.mvp]).filter((v): v is number => v !== undefined);
    const picks = new Map<string, number>();
    for (const x of mine) if (x.l.pick) picks.set(x.l.pick, (picks.get(x.l.pick) ?? 0) + 1);
    return {
      maps: mine.length,
      mvps: mine.filter((x) => x.mvp).length,
      kda: game.stats.some((f) => f.key === "k") ? Math.round(((sum("k") + sum("a")) / Math.max(1, sum("d"))) * 100) / 100 : null,
      main: mainField && mainValues.length ? { label: mainField.short, value: Math.round(mainValues.reduce((a, b) => a + b, 0) / mainValues.length) } : null,
      topPick: [...picks].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    };
  };

  const players = team.players.map((p) => {
    let present = 0, late = 0, absent = 0, justified = 0, unforeseen = 0, responded = 0, checked = 0;
    for (const e of past) {
      const d = declared.find((x) => x.event_id === e.id && x.player_id === p.id);
      if (d) responded++;
      const mark = e.attendance?.[String(p.id)];
      // une dispo « Absent » envoyée plus de 2 h avant le début compte comme prévenue
      const warned = d?.status === "NO" && sqliteDate(d.updated_at).getTime() <= new Date(e.start_at).getTime() - SUB_CALL_WINDOW_MS;
      const isAbsent = mark ? mark === "ABSENT" : d?.status === "NO";
      if (mark) checked++;
      if (mark === "PRESENT") present++;
      if (mark === "LATE") late++;
      if (isAbsent) {
        absent++;
        if (warned) justified++;
        else unforeseen++;
      }
    }
    return {
      id: p.id,
      name: p.name,
      role: p.role,
      is_sub: p.is_sub,
      events: past.length,
      responded,
      checked,
      present,
      late,
      absent,
      justified,
      unforeseen,
      responseRate: ratio(responded, past.length),
      presenceRate: ratio(present + late, checked),
      punctuality: ratio(present, present + late),
      perf: perfOf(p.id),
    };
  });

  return {
    team: { id: team.id, name: team.name, color: team.color, game: game.id },
    days,
    totals: { matches: played.length, won: count("W"), lost: count("L"), draw: count("D"), winrate: ratio(count("W"), played.length) },
    maps: finish(maps),
    sides: finish(sides),
    players,
    recent: played
      .slice(-10)
      .reverse()
      .map((e) => ({ id: e.id, title: e.title, type: e.type, start_at: e.start_at, result: e.result! })),
    pastEvents: past.length,
    withAttendance: past.filter((e) => e.attendance).length,
  };
}

export type TeamStats = NonNullable<ReturnType<typeof teamStats>>;
