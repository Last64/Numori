import { db, type EventRow, type EventType, type Player, type Team } from "./db";
import { gameOfTeam, type EventDetails } from "./games";
import { EVENT_TYPE_INFO } from "./labels";
import type { Attendance, PlayerAvailability, ScrimResult } from "./models";
import type { StratHub } from "./strat";
import { searchTerms } from "./text";

export type TeamWithPlayers = Team & { players: Player[] };
/** Un événement tel que l'API le renvoie : JSON décodé, équipe et dispos jointes */
export type PendingPlayer = { player_id: number; name: string; discord_id: string | null };
export type EventWithDetails = Omit<EventRow, "details" | "result" | "strat" | "attendance" | "convened"> & {
  /** id du jeu de l'équipe (voir lib/games.ts) */
  game: string;
  details: EventDetails;
  result: ScrimResult | null;
  strat: StratHub | null;
  attendance: Attendance | null;
  /** joueurs convoqués choisis à la main ; null = les titulaires */
  convened: number[] | null;
  /** convoqués (ou titulaires) qui n'ont pas encore répondu */
  pending: PendingPlayer[];
  team: Pick<Team, "id" | "name" | "color" | "game" | "discord_channel_id">;
  availability: PlayerAvailability[];
};

function parseJson<T>(s: string | null, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

/** Équipes d'un espace */
export function listTeams(ws: number): TeamWithPlayers[] {
  const teams = db().prepare("SELECT * FROM teams WHERE workspace_id = ? ORDER BY name").all(ws) as unknown as Team[];
  const players = db()
    .prepare("SELECT p.* FROM players p JOIN teams t ON t.id = p.team_id WHERE t.workspace_id = ? ORDER BY p.name")
    .all(ws) as unknown as Player[];
  return teams.map((t) => ({ ...t, players: players.filter((p) => p.team_id === t.id) }));
}

/**
 * Une équipe avec ses joueurs. `ws` : l'espace de la personne connectée (une équipe d'un autre espace n'existe pas pour elle) ;
 * null seulement pour les traitements internes (rappels, notifications).
 */
export function getTeam(id: number, ws: number | null): TeamWithPlayers | null {
  const team = db().prepare("SELECT * FROM teams WHERE id = ?").get(id) as unknown as Team | undefined;
  if (!team || (ws !== null && team.workspace_id !== ws)) return null;
  const players = db().prepare("SELECT * FROM players WHERE team_id = ? ORDER BY name").all(id) as unknown as Player[];
  return { ...team, players };
}

function withDetails(rows: EventRow[]): EventWithDetails[] {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const teamIds = [...new Set(rows.map((r) => r.team_id))];
  const marks = (n: number) => Array(n).fill("?").join(",");
  // seulement les équipes concernées (et non toutes celles de tous les clubs)
  const teams = new Map((db().prepare(`SELECT * FROM teams WHERE id IN (${marks(teamIds.length)})`).all(...teamIds) as unknown as Team[]).map((t) => [t.id, t]));
  const avail = db()
    .prepare(
      `SELECT a.event_id, a.player_id, a.status, p.name AS player_name, p.discord_id
       FROM availability a JOIN players p ON p.id = a.player_id
       WHERE a.event_id IN (${ids.map(() => "?").join(",")})`,
    )
    .all(...ids) as unknown as (PlayerAvailability & { event_id: number })[];
  const roster = db()
    .prepare(`SELECT id, team_id, name, discord_id, is_sub FROM players WHERE team_id IN (${teamIds.map(() => "?").join(",")}) ORDER BY name`)
    .all(...teamIds) as unknown as Pick<Player, "id" | "team_id" | "name" | "discord_id" | "is_sub">[];
  // regroupés une fois, pour ne pas reparcourir toutes les réponses à chaque événement
  const availBy = new Map<number, typeof avail>();
  for (const a of avail) (availBy.get(a.event_id) ?? availBy.set(a.event_id, []).get(a.event_id)!).push(a);
  const rosterBy = new Map<number, typeof roster>();
  for (const p of roster) (rosterBy.get(p.team_id) ?? rosterBy.set(p.team_id, []).get(p.team_id)!).push(p);
  return rows.map((r) => {
    const t = teams.get(r.team_id)!;
    const convened = parseJson<number[] | null>(r.convened, null);
    const mine = availBy.get(r.id) ?? [];
    const answered = new Set(mine.map((a) => a.player_id));
    const called = (rosterBy.get(r.team_id) ?? []).filter((p) => (convened ? convened.includes(p.id) : !p.is_sub));
    return {
      ...r,
      game: gameOfTeam(t.game).id,
      details: parseJson<EventDetails>(r.details, {}),
      result: parseJson<ScrimResult | null>(r.result, null),
      strat: parseJson<StratHub | null>(r.strat, null),
      attendance: parseJson<Attendance | null>(r.attendance, null),
      convened,
      pending: called.filter((p) => !answered.has(p.id)).map((p) => ({ player_id: p.id, name: p.name, discord_id: p.discord_id })),
      team: { id: t.id, name: t.name, color: t.color, game: t.game, discord_channel_id: t.discord_channel_id },
      availability: mine.map(({ player_id, player_name, discord_id, status }) => ({ player_id, player_name, discord_id, status })),
    };
  });
}

export function listEvents(ws: number, opts: { from?: string; to?: string; teamIds?: number[]; limit?: number }): EventWithDetails[] {
  const where: string[] = ["team_id IN (SELECT id FROM teams WHERE workspace_id = ?)"];
  const params: (string | number)[] = [ws];
  // un événement est visible s'il chevauche la période demandée
  if (opts.from) {
    where.push("end_at > ?");
    params.push(opts.from);
  }
  if (opts.to) {
    where.push("start_at < ?");
    params.push(opts.to);
  }
  if (opts.teamIds?.length) {
    where.push(`team_id IN (${opts.teamIds.map(() => "?").join(",")})`);
    params.push(...opts.teamIds);
  }
  const sql = `SELECT * FROM events WHERE ${where.join(" AND ")} ORDER BY start_at${
    opts.limit ? " LIMIT " + Math.floor(opts.limit) : ""
  }`;
  return withDetails(db().prepare(sql).all(...params) as unknown as EventRow[]);
}

/** Un événement ; `ws` comme pour getTeam (null pour les traitements internes) */
export function getEvent(id: number, ws: number | null): EventWithDetails | null {
  const row = db().prepare("SELECT * FROM events WHERE id = ?").get(id) as unknown as EventRow | undefined;
  if (!row) return null;
  if (ws !== null && !db().prepare("SELECT 1 FROM teams WHERE id = ? AND workspace_id = ?").get(row.team_id, ws)) return null;
  return withDetails([row])[0];
}

/** Événements qui commencent dans les `minutes` prochaines minutes et dont le rappel n'est pas encore parti */
export function dueReminders(minutes: number): EventWithDetails[] {
  const now = new Date();
  const limit = new Date(now.getTime() + minutes * 60_000);
  const rows = db()
    .prepare("SELECT * FROM events WHERE reminder_sent = 0 AND start_at > ? AND start_at <= ? ORDER BY start_at")
    .all(now.toISOString(), limit.toISOString()) as unknown as EventRow[];
  return withDetails(rows);
}

/** Événements dont la relance de la veille n'est pas partie, qui commencent entre from et to (voir lib/nudges.ts) */
export function pendingNudges(from: Date, to: Date): EventWithDetails[] {
  const rows = db()
    .prepare("SELECT * FROM events WHERE nudge_sent = 0 AND start_at > ? AND start_at <= ? ORDER BY start_at")
    .all(from.toISOString(), to.toISOString()) as unknown as EventRow[];
  return withDetails(rows);
}

export type SearchFilters = { types?: EventType[]; teamId?: number; period?: "upcoming" | "past" | "all"; limit?: number };
export type SearchResults = {
  events: EventWithDetails[];
  eventCount: number;
  teams: Team[];
  players: (Player & { team_name: string; team_color: string })[];
};

const escapeLike = (t: string) => `%${t.replace(/[\\%_]/g, (c) => "\\" + c)}%`;

/** Chaque mot doit apparaître quelque part dans `haystack` (déjà passé par norm) */
function termsWhere(haystack: string, terms: string[], where: string[], params: (string | number)[]) {
  for (const t of terms) {
    where.push(`${haystack} LIKE ? ESCAPE '\\'`);
    params.push(escapeLike(t));
  }
}

export function search(ws: number, q: string, filters: SearchFilters = {}): SearchResults {
  const terms = searchTerms(q);
  const now = new Date().toISOString();

  // le libellé du type (« Entraînement »…) est cherchable comme le reste
  const typeLabel = `CASE e.type ${Object.entries(EVENT_TYPE_INFO)
    .map(([k, v]) => `WHEN '${k}' THEN '${v.label.replace(/'/g, "''")}'`)
    .join(" ")} ELSE '' END`;
  const eventText = `norm(e.title || ' ' || coalesce(e.opponent, '') || ' ' || coalesce(e.location, '') || ' ' || coalesce(e.notes, '') || ' ' || t.name || ' ' || coalesce(t.game, '') || ' ' || ${typeLabel})`;
  const where: string[] = ["t.workspace_id = ?"];
  const params: (string | number)[] = [ws];
  termsWhere(eventText, terms, where, params);
  if (filters.types?.length) {
    where.push(`e.type IN (${filters.types.map(() => "?").join(",")})`);
    params.push(...filters.types);
  }
  if (filters.teamId) {
    where.push("e.team_id = ?");
    params.push(filters.teamId);
  }
  if (filters.period === "upcoming") {
    where.push("e.end_at > ?");
    params.push(now);
  } else if (filters.period === "past") {
    where.push("e.end_at <= ?");
    params.push(now);
  }
  const from = `FROM events e JOIN teams t ON t.id = e.team_id WHERE ${where.join(" AND ")}`;
  const eventCount = (db().prepare(`SELECT count(*) AS n ${from}`).get(...params) as { n: number }).n;
  // d'abord les événements à venir (le plus proche en premier), puis les passés (le plus récent en premier)
  const rows = db()
    .prepare(
      `SELECT e.* ${from}
       ORDER BY e.end_at <= ?, CASE WHEN e.end_at > ? THEN e.start_at END ASC, e.start_at DESC
       LIMIT ${Math.floor(filters.limit ?? 30)}`,
    )
    .all(...params, now, now) as unknown as EventRow[];

  // équipes et joueurs : seulement sur une vraie recherche, sans filtre propre aux événements
  const people = terms.length > 0 && !filters.types?.length && (filters.period ?? "all") === "all";
  let teams: Team[] = [];
  let players: SearchResults["players"] = [];
  if (people) {
    const tw: string[] = ["t.workspace_id = ?"];
    const tp: (string | number)[] = [ws];
    termsWhere(`norm(t.name || ' ' || coalesce(t.game, ''))`, terms, tw, tp);
    if (filters.teamId) {
      tw.push("t.id = ?");
      tp.push(filters.teamId);
    }
    teams = db().prepare(`SELECT t.* FROM teams t WHERE ${tw.join(" AND ")} ORDER BY t.name LIMIT 10`).all(...tp) as unknown as Team[];

    const pw: string[] = ["t.workspace_id = ?"];
    const pp: (string | number)[] = [ws];
    termsWhere(`norm(p.name || ' ' || coalesce(p.role, '') || ' ' || t.name)`, terms, pw, pp);
    if (filters.teamId) {
      pw.push("t.id = ?");
      pp.push(filters.teamId);
    }
    players = db()
      .prepare(
        `SELECT p.*, t.name AS team_name, t.color AS team_color FROM players p JOIN teams t ON t.id = p.team_id
         WHERE ${pw.join(" AND ")} ORDER BY p.name LIMIT 10`,
      )
      .all(...pp) as unknown as SearchResults["players"];
  }

  return { events: withDetails(rows), eventCount, teams, players };
}

export type HeadToHead = {
  opponent: string;
  wins: number;
  losses: number;
  draws: number;
  matches: { id: number; type: EventType; title: string; start_at: string; outcome: "W" | "L" | "D"; scoreUs: number; scoreThem: number }[];
};

/** Les autres rencontres de l'équipe contre le même adversaire, avec un compte-rendu (accents et majuscules ignorés) */
export function headToHead(event: EventWithDetails): HeadToHead | null {
  if (!event.opponent?.trim()) return null;
  const rows = db()
    .prepare("SELECT * FROM events WHERE team_id = ? AND id != ? AND result IS NOT NULL AND norm(opponent) = norm(?) ORDER BY start_at DESC LIMIT 20")
    .all(event.team_id, event.id, event.opponent.trim()) as unknown as EventRow[];
  const matches = rows.flatMap((r) => {
    const res = parseJson<ScrimResult | null>(r.result, null);
    return res ? [{ id: r.id, type: r.type, title: r.title, start_at: r.start_at, outcome: res.outcome, scoreUs: res.scoreUs, scoreThem: res.scoreThem }] : [];
  });
  return {
    opponent: event.opponent.trim(),
    wins: matches.filter((m) => m.outcome === "W").length,
    losses: matches.filter((m) => m.outcome === "L").length,
    draws: matches.filter((m) => m.outcome === "D").length,
    matches,
  };
}
