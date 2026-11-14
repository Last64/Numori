import type { EventType } from "./constants";
import { db } from "./db";
import type { ScrimResult } from "./models";
import { normalize } from "./text";

/**
 * Fiches adversaires. Le bilan (victoires, maps, prochains matchs) se calcule à partir des événements du club
 * dont le champ « adversaire » porte ce nom, sans tenir compte des majuscules, des accents ni des espaces autour.
 * La fiche elle-même ne garde que ce que le staff écrit : notes, joueurs adverses, lien.
 */
export const opponentKey = (name: string) => normalize(name.trim()).replace(/\s+/g, " ");

type Row = { id: number; team_id: number; type: EventType; title: string; opponent: string; start_at: string; result: string | null };
type FileRow = { id: number; name: string; name_key: string; notes: string; players: string; link: string | null; updated_at: string };

export type OpponentSummary = {
  name: string;
  key: string;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  lastAt: string | null;
  nextAt: string | null;
  hasFile: boolean;
};

export type OpponentMatch = { id: number; team_id: number; type: EventType; title: string; start_at: string; result: ScrimResult | null };
export type OpponentMapStat = { map: string; played: number; wins: number; losses: number; roundsUs: number; roundsThem: number };
export type OpponentFile = { name: string; notes: string; players: string[]; link: string | null; updated_at: string | null };

export type OpponentDetail = OpponentSummary & {
  file: OpponentFile;
  /** rencontres passées et à venir, les plus récentes d'abord */
  matches: OpponentMatch[];
  upcoming: OpponentMatch[];
  maps: OpponentMapStat[];
  strats: { id: number; title: string; map: string; event_id: number | null }[];
  teams: { id: number; name: string; color: string }[];
};

function parse<T>(s: string | null, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

function eventsOf(ws: number) {
  return db()
    .prepare(
      `SELECT e.id, e.team_id, e.type, e.title, e.opponent, e.start_at, e.result FROM events e JOIN teams t ON t.id = e.team_id
       WHERE t.workspace_id = ? AND e.opponent IS NOT NULL AND trim(e.opponent) != '' ORDER BY e.start_at DESC`,
    )
    .all(ws) as unknown as Row[];
}

function filesOf(ws: number) {
  return db().prepare("SELECT * FROM opponents WHERE workspace_id = ?").all(ws) as unknown as FileRow[];
}

function summarize(name: string, key: string, rows: Row[], hasFile: boolean, now: string): OpponentSummary {
  const results = rows.map((r) => parse<ScrimResult | null>(r.result, null)).filter((r): r is ScrimResult => !!r);
  const past = rows.filter((r) => r.start_at <= now);
  const future = rows.filter((r) => r.start_at > now);
  return {
    name,
    key,
    played: results.length,
    wins: results.filter((r) => r.outcome === "W").length,
    losses: results.filter((r) => r.outcome === "L").length,
    draws: results.filter((r) => r.outcome === "D").length,
    lastAt: past[0]?.start_at ?? null,
    nextAt: future.length ? future[future.length - 1].start_at : null,
    hasFile,
  };
}

/** Tous les adversaires du club : ceux déjà rencontrés ou prévus au planning, et ceux qui ont une fiche */
export function listOpponents(ws: number): OpponentSummary[] {
  const now = new Date().toISOString();
  const groups = new Map<string, { name: string; rows: Row[] }>();
  for (const r of eventsOf(ws)) {
    const key = opponentKey(r.opponent);
    const g = groups.get(key) ?? groups.set(key, { name: r.opponent.trim(), rows: [] }).get(key)!;
    g.rows.push(r);
  }
  const files = new Map(filesOf(ws).map((f) => [f.name_key, f]));
  const keys = new Set([...groups.keys(), ...files.keys()]);
  return [...keys]
    .map((key) => summarize(files.get(key)?.name ?? groups.get(key)!.name, key, groups.get(key)?.rows ?? [], files.has(key), now))
    .sort((a, b) => (b.nextAt ? 1 : 0) - (a.nextAt ? 1 : 0) || (b.lastAt ?? "").localeCompare(a.lastAt ?? "") || a.name.localeCompare(b.name, "fr"));
}

/** La fiche complète d'un adversaire ; null s'il n'apparaît nulle part dans ce club */
export function getOpponent(ws: number, name: string): OpponentDetail | null {
  const key = opponentKey(name);
  if (!key) return null;
  const now = new Date().toISOString();
  const rows = eventsOf(ws).filter((r) => opponentKey(r.opponent) === key);
  const file = filesOf(ws).find((f) => f.name_key === key);
  if (!rows.length && !file) return null;
  const display = file?.name ?? rows[0].opponent.trim();
  const toMatch = (r: Row): OpponentMatch => ({ id: r.id, team_id: r.team_id, type: r.type, title: r.title, start_at: r.start_at, result: parse<ScrimResult | null>(r.result, null) });

  // bilan par map, sur les rencontres avec un score
  const maps = new Map<string, OpponentMapStat>();
  for (const r of rows) {
    for (const m of parse<ScrimResult | null>(r.result, null)?.maps ?? []) {
      if (!m.map) continue;
      const s = maps.get(m.map) ?? maps.set(m.map, { map: m.map, played: 0, wins: 0, losses: 0, roundsUs: 0, roundsThem: 0 }).get(m.map)!;
      s.played++;
      if (m.us > m.them) s.wins++;
      else if (m.us < m.them) s.losses++;
      s.roundsUs += m.us;
      s.roundsThem += m.them;
    }
  }

  const ids = rows.map((r) => r.id);
  const strats = ids.length
    ? (db()
        .prepare(`SELECT id, title, map, event_id FROM boards WHERE workspace_id = ? AND event_id IN (${ids.map(() => "?").join(",")}) ORDER BY updated_at DESC`)
        .all(ws, ...ids) as unknown as OpponentDetail["strats"])
    : [];
  const teamIds = [...new Set(rows.map((r) => r.team_id))];
  const teams = teamIds.length
    ? (db()
        .prepare(`SELECT id, name, color FROM teams WHERE workspace_id = ? AND id IN (${teamIds.map(() => "?").join(",")}) ORDER BY name`)
        .all(ws, ...teamIds) as unknown as OpponentDetail["teams"])
    : [];

  return {
    ...summarize(display, key, rows, !!file, now),
    file: {
      name: display,
      notes: file?.notes ?? "",
      players: parse<string[]>(file?.players ?? null, []),
      link: file?.link ?? null,
      updated_at: file?.updated_at ?? null,
    },
    matches: rows.filter((r) => r.start_at <= now).map(toMatch),
    upcoming: rows
      .filter((r) => r.start_at > now)
      .reverse()
      .map(toMatch),
    maps: [...maps.values()].sort((a, b) => b.played - a.played || a.map.localeCompare(b.map)),
    strats,
    teams,
  };
}

/** Crée ou met à jour la fiche (le nom affiché peut changer de casse, la clé reste la même) */
export function saveOpponentFile(ws: number, f: { name: string; notes: string; players: string[]; link: string | null }) {
  db()
    .prepare(
      `INSERT INTO opponents (workspace_id, name, name_key, notes, players, link) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (workspace_id, name_key) DO UPDATE SET name = excluded.name, notes = excluded.notes, players = excluded.players,
         link = excluded.link, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
    )
    .run(ws, f.name, opponentKey(f.name), f.notes, JSON.stringify(f.players), f.link);
}

/** Supprime la fiche (notes, joueurs, lien) ; les événements contre cet adversaire restent */
export function deleteOpponentFile(ws: number, name: string) {
  return db().prepare("DELETE FROM opponents WHERE workspace_id = ? AND name_key = ?").run(ws, opponentKey(name)).changes > 0;
}
