import type { AvailabilityStatus } from "./constants";
import { GLOBAL_GAME, requiredPlayers, type EventDetails, type GameConfig } from "./games";

/** Réponse d'un joueur pour un événement */
export type PlayerAvailability = {
  player_id: number;
  player_name: string;
  discord_id: string | null;
  status: AvailabilityStatus;
};

/** Stats d'un joueur sur une map : colonnes définies par `stats` dans la config du jeu */
export type PlayerLine = { player_id: number; pick?: string; stats: Record<string, number> };

/** `side` : côté de départ (Attaque/Défense, CT/T) ou côté de la game (Blue/Red) */
export type MapResult = { map: string; us: number; them: number; side?: string; players?: PlayerLine[] };

/** Compte-rendu rapide d'un scrim ou d'un match terminé */
export type ScrimResult = {
  scoreUs: number;
  scoreThem: number;
  outcome: "W" | "L" | "D";
  maps: MapResult[];
  link: string | null;
  tags: string[];
  /** d'où viennent les stats : saisie du staff, ou un import (faceit, ballchasing…) */
  source?: "manual" | string;
  /** dernière mise à jour des stats, pour afficher « mis à jour il y a… » */
  updatedAt?: string;
};

export const RESULT_TAGS = ["Bonne comm", "Bon early", "Mauvais early", "Retakes", "Utility", "Clutchs", "Draft", "Macro", "Tilt", "Erreurs de rotation"];

const int = (v: unknown) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= 0 && n <= 999 ? n : 0;
};

/** Une ligne de stats : seulement les joueurs de l'équipe et les colonnes du jeu */
function sanitizeLines(raw: unknown, game: GameConfig, playerIds: number[] | null): PlayerLine[] {
  const seen = new Set<number>();
  return (Array.isArray(raw) ? raw : [])
    .filter((p): p is Record<string, unknown> => !!p && typeof p === "object")
    .map((p) => {
      const id = Number(p.player_id);
      const statsIn = p.stats && typeof p.stats === "object" ? (p.stats as Record<string, unknown>) : {};
      const stats: Record<string, number> = {};
      for (const f of game.stats) {
        const v = Number(statsIn[f.key]);
        if (statsIn[f.key] !== "" && statsIn[f.key] != null && Number.isFinite(v) && v >= 0) stats[f.key] = Math.min(Math.round(v), f.max ?? 999);
      }
      const pick = typeof p.pick === "string" ? p.pick.trim().slice(0, 30) : "";
      // pas de choix possible pour ce jeu → rien ; liste officielle → valeur de la liste ; sinon texte libre
      const validPick = !!game.pick && !!pick && (!game.pick.options.length || game.pick.options.includes(pick));
      return { player_id: id, ...(validPick ? { pick } : {}), stats };
    })
    .filter((p) => Number.isInteger(p.player_id) && (!playerIds || playerIds.includes(p.player_id)) && !seen.has(p.player_id) && seen.add(p.player_id))
    .filter((p) => p.pick || Object.keys(p.stats).length)
    .slice(0, 12);
}

export function sanitizeResult(raw: unknown, game: GameConfig = GLOBAL_GAME, playerIds: number[] | null = null): ScrimResult | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const maps = (Array.isArray(r.maps) ? r.maps : [])
    .filter((m): m is Record<string, unknown> => !!m && typeof m === "object" && typeof m.map === "string" && !!m.map.trim())
    .slice(0, 9)
    .map((m) => ({
      map: String(m.map).trim().slice(0, 40),
      us: int(m.us),
      them: int(m.them),
      ...(typeof m.side === "string" && m.side.trim() ? { side: m.side.trim().slice(0, 20) } : {}),
      ...(Array.isArray(m.players) ? { players: sanitizeLines(m.players, game, playerIds) } : {}),
    }));
  const scoreUs = int(r.scoreUs);
  const scoreThem = int(r.scoreThem);
  const outcome = r.outcome === "W" || r.outcome === "L" || r.outcome === "D" ? r.outcome : scoreUs > scoreThem ? "W" : scoreUs < scoreThem ? "L" : "D";
  const link = typeof r.link === "string" && /^https?:\/\//i.test(r.link.trim()) ? r.link.trim().slice(0, 500) : null;
  const tags = (Array.isArray(r.tags) ? r.tags : [])
    .filter((t): t is string => typeof t === "string" && !!t.trim())
    .map((t) => t.trim().slice(0, 30))
    .slice(0, 12);
  const source = typeof r.source === "string" && /^[a-z]{2,20}$/.test(r.source) ? r.source : "manual";
  return { scoreUs, scoreThem, outcome, maps, link, tags, source, updatedAt: new Date().toISOString() };
}

const kda = (s: Record<string, number>) => ((s.k ?? 0) + (s.a ?? 0)) / Math.max(1, s.d ?? 0);
export const mvpValue = (game: GameConfig, stats: Record<string, number>) => (game.mvp === "kda" ? kda(stats) : (stats[game.mvp] ?? -1));

/** Meilleur joueur d'une map (null sans stats) */
export function mapMvp(game: GameConfig, map: MapResult): number | null {
  const lines = (map.players ?? []).filter((p) => Object.keys(p.stats).length);
  if (!lines.length) return null;
  return lines.reduce((best, p) => (mvpValue(game, p.stats) > mvpValue(game, best.stats) ? p : best)).player_id;
}

export type PlayerTotal = { player_id: number; maps: number; picks: string[]; stats: Record<string, number>; kda: number | null };

/** Stats d'un joueur sur tout le match : somme ou moyenne selon la colonne */
export function matchTotals(game: GameConfig, result: ScrimResult): PlayerTotal[] {
  const by = new Map<number, PlayerLine[]>();
  for (const m of result.maps) for (const p of m.players ?? []) by.set(p.player_id, [...(by.get(p.player_id) ?? []), p]);
  return [...by].map(([player_id, lines]) => {
    const stats: Record<string, number> = {};
    for (const f of game.stats) {
      const values = lines.map((l) => l.stats[f.key]).filter((v): v is number => v !== undefined);
      if (!values.length) continue;
      const sum = values.reduce((a, b) => a + b, 0);
      stats[f.key] = f.total === "sum" ? sum : Math.round(sum / values.length);
    }
    const hasKda = game.stats.some((f) => f.key === "k") && stats.k !== undefined;
    return {
      player_id,
      maps: lines.length,
      picks: [...new Set(lines.map((l) => l.pick).filter((p): p is string => !!p))],
      stats,
      kda: hasKda ? Math.round(kda(stats) * 100) / 100 : null,
    };
  });
}

type RosterPlayer = { id: number; name: string; is_sub: number; discord_id: string | null };

export type RosterStatus = {
  ready: number;
  required: number;
  complete: boolean;
  /** titulaires qui ont répondu absent */
  absentStarters: RosterPlayer[];
  /** remplaçants qui n'ont pas dit non */
  subs: RosterPlayer[];
  pending: number;
};

/** Joueurs prêts : titulaires disponibles + remplaçants disponibles */
export function rosterStatus(
  game: GameConfig,
  details: EventDetails,
  players: RosterPlayer[],
  availability: Pick<PlayerAvailability, "player_id" | "status">[],
): RosterStatus {
  const statusOf = (p: RosterPlayer) => availability.find((a) => a.player_id === p.id)?.status;
  const starters = players.filter((p) => !p.is_sub);
  const subsList = players.filter((p) => p.is_sub);
  const ready =
    starters.filter((p) => statusOf(p) === "YES").length + subsList.filter((p) => ["YES", "SUB"].includes(statusOf(p) ?? "")).length;
  const required = requiredPlayers(game, details, starters.length);
  return {
    ready,
    required,
    complete: ready >= required,
    absentStarters: starters.filter((p) => statusOf(p) === "NO"),
    subs: subsList.filter((p) => statusOf(p) !== "NO"),
    pending: players.filter((p) => !statusOf(p)).length,
  };
}

/** « Appel sub » : un titulaire absent, le roster pas complet, et l'événement commence dans moins de 2 h */
export const SUB_CALL_WINDOW_MS = 2 * 3600_000;
export function canCallSub(event: { start_at: string; end_at: string }, roster: RosterStatus, now = Date.now()) {
  const start = new Date(event.start_at).getTime();
  return (
    roster.absentStarters.length > 0 && !roster.complete && start - now <= SUB_CALL_WINDOW_MS && new Date(event.end_at).getTime() > now
  );
}

/** Présence réelle notée par le staff après l'événement */
export const ATTENDANCE = ["PRESENT", "LATE", "ABSENT"] as const;
export type AttendanceMark = (typeof ATTENDANCE)[number];
export type Attendance = Record<string, AttendanceMark>;
export const ATTENDANCE_INFO: Record<AttendanceMark, { label: string; color: string }> = {
  PRESENT: { label: "À l'heure", color: "#4f9e72" },
  LATE: { label: "En retard", color: "#cf9440" },
  ABSENT: { label: "Absent", color: "#d0595f" },
};

export function sanitizeAttendance(raw: unknown, playerIds: number[]): Attendance | null {
  if (!raw || typeof raw !== "object") return null;
  const out: Attendance = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (playerIds.includes(Number(k)) && (ATTENDANCE as readonly unknown[]).includes(v)) out[k] = v as AttendanceMark;
  }
  return Object.keys(out).length ? out : null;
}

/** Liste des joueurs convoqués : ids uniques de l'équipe ; null (ou absent) = les titulaires */
export function sanitizeConvened(raw: unknown, playerIds: number[]): number[] | null {
  if (!Array.isArray(raw)) return null;
  return [...new Set(raw.map(Number))].filter((id) => playerIds.includes(id));
}
