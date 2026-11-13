import { readState, touchState } from "../appState";
import { COMPETITIVE_TYPES } from "../constants";
import { db, type Player } from "../db";
import { gameOfTeam, getGame, VALORANT_AGENTS } from "../games";
import { sanitizeResult, type MapResult, type ScrimResult } from "../models";
import { syncTournamentFromEvent } from "../tournamentSync";
import { getEvent, getTeam, listEvents, type EventWithDetails } from "../queries";

/**
 * Import des stats Valorant via l'API HenrikDev (non officielle : elle relaie les données de Riot
 * sans être approuvée par Riot, elle peut donc s'arrêter du jour au lendemain).
 * Doc : https://docs.henrikdev.xyz — on cherche, dans l'historique des joueurs (Riot ID),
 * les parties jouées pendant le créneau de l'événement, puis on remplit la fiche de stats.
 *
 * Config (web/.env.local) : HENRIK_API_KEY, et VALORANT_REGION (eu par défaut : na, eu, ap, kr, br, latam).
 */

const REGIONS = ["na", "eu", "ap", "kr", "br", "latam"];
const base = () => (process.env.HENRIK_API_URL ?? "https://api.henrikdev.xyz").replace(/\/$/, "");
const region = () => (REGIONS.includes(process.env.VALORANT_REGION ?? "") ? process.env.VALORANT_REGION! : "eu");
export const valorantImportConfigured = () => !!process.env.HENRIK_API_KEY;

// fenêtre de recherche autour du créneau prévu (les scrims commencent souvent en retard)
const BEFORE_MS = 45 * 60_000;
const AFTER_MS = 3 * 3600_000;

/* Structure des réponses (schéma MatchesV4 de l'API) : seulement ce qu'on lit */
type HPlayer = {
  puuid: string;
  name: string;
  tag: string;
  team_id: string;
  agent: { name: string };
  stats: { score: number; kills: number; deaths: number; assists: number; headshots: number; bodyshots: number; legshots: number; damage: { dealt: number } };
};
type HMatch = {
  metadata: { match_id: string; map: { name: string }; started_at: string; is_completed: boolean; queue: { id: string; name: string | null } };
  players: HPlayer[];
  teams: { team_id: string; rounds: { won: number; lost: number }; won: boolean }[];
  rounds: { winning_team: string; winning_team_role: string | null; first_blood?: { puuid: string } | null }[];
};

export class ImportError extends Error {
  constructor(
    message: string,
    public code: "not_configured" | "not_valorant" | "no_riot_id" | "api" | "not_found" | "too_early",
  ) {
    super(message);
  }
}

async function henrik<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(base() + path, { headers: { Authorization: process.env.HENRIK_API_KEY ?? "" }, signal: AbortSignal.timeout(15_000), cache: "no-store" });
  } catch (err) {
    throw new ImportError(`L'API Valorant ne répond pas (${(err as Error).message})`, "api");
  }
  if (res.status === 401 || res.status === 403) throw new ImportError("La clé HenrikDev est refusée : vérifie HENRIK_API_KEY dans web/.env.local", "api");
  if (res.status === 404) throw new ImportError("Riot ID introuvable : vérifie le pseudo#tag du joueur dans Équipes", "api");
  if (res.status === 429) throw new ImportError("Trop de demandes à l'API Valorant pour le moment, réessaie dans une minute", "api");
  if (!res.ok) throw new ImportError(`L'API Valorant a répondu ${res.status}`, "api");
  const json = (await res.json()) as { data: T };
  return json.data;
}

const riotKey = (name: string, tag: string) => `${name}#${tag}`.trim().toLowerCase();
const splitRiot = (id: string) => {
  const i = id.lastIndexOf("#");
  return { name: id.slice(0, i), tag: id.slice(i + 1) };
};

/** Les parties des joueurs de l'équipe jouées pendant le créneau de l'événement, dans l'ordre */
export async function findTeamMatches(event: Pick<EventWithDetails, "start_at" | "end_at">, players: Player[]): Promise<HMatch[]> {
  const withRiot = [...players].filter((p) => p.riot_id).sort((a, b) => a.is_sub - b.is_sub);
  if (!withRiot.length) throw new ImportError("Aucun joueur n'a de Riot ID : ajoute-les dans l'onglet Équipes", "no_riot_id");
  const from = new Date(event.start_at).getTime() - BEFORE_MS;
  const to = new Date(event.end_at).getTime() + AFTER_MS;
  const ours = new Set(withRiot.map((p) => p.riot_id!.toLowerCase()));
  // au moins 2 joueurs de l'équipe dans la partie, pour ne pas prendre une ranked en solo
  const minOurs = Math.min(2, withRiot.length);

  const found = new Map<string, HMatch>();
  // l'historique d'un joueur suffit d'habitude ; on en essaie jusqu'à 3 si un compte n'a rien
  for (const p of withRiot.slice(0, 3)) {
    const { name, tag } = splitRiot(p.riot_id!);
    const list = await henrik<HMatch[]>(`/valorant/v4/matches/${region()}/pc/${encodeURIComponent(name)}/${encodeURIComponent(tag)}?size=10`);
    for (const m of list) {
      const t = new Date(m.metadata.started_at).getTime();
      const count = m.players.filter((x) => ours.has(riotKey(x.name, x.tag))).length;
      if (m.metadata.is_completed && t >= from && t <= to && count >= minOurs) found.set(m.metadata.match_id, m);
    }
    if (found.size) break;
  }
  return [...found.values()].sort((a, b) => a.metadata.started_at.localeCompare(b.metadata.started_at));
}

const agentName = (n: string) => VALORANT_AGENTS.find((a) => a.toLowerCase() === n.trim().toLowerCase());

/** Une partie HenrikDev → une map de la fiche (score en rounds, side de départ, stats de nos joueurs) */
export function toMapResult(m: HMatch, players: Player[]): MapResult {
  const idByRiot = new Map(players.filter((p) => p.riot_id).map((p) => [p.riot_id!.toLowerCase(), p.id]));
  const ours = m.players.filter((x) => idByRiot.has(riotKey(x.name, x.tag)));
  // notre camp = celui où sont la plupart de nos joueurs
  const counts = new Map<string, number>();
  for (const x of ours) counts.set(x.team_id, (counts.get(x.team_id) ?? 0) + 1);
  const ourTeam = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const team = m.teams.find((t) => t.team_id === ourTeam);
  const us = team?.rounds.won ?? 0;
  const them = team?.rounds.lost ?? 0;
  const rounds = Math.max(1, m.rounds.length || us + them);

  // side de départ : déduit du premier round (rôle de l'équipe qui l'a gagné)
  let side: string | undefined;
  const r0 = m.rounds[0];
  if (r0?.winning_team_role) {
    const winnerAttacks = /att/i.test(r0.winning_team_role);
    const weAttack = r0.winning_team === ourTeam ? winnerAttacks : !winnerAttacks;
    side = weAttack ? "Attaque" : "Défense";
  }

  const map = getGame("valorant").maps.find((n) => n.toLowerCase() === m.metadata.map.name.toLowerCase()) ?? m.metadata.map.name;
  return {
    map,
    us,
    them,
    ...(side ? { side } : {}),
    players: ours.map((x) => {
      const shots = x.stats.headshots + x.stats.bodyshots + x.stats.legshots;
      const pick = agentName(x.agent.name);
      return {
        player_id: idByRiot.get(riotKey(x.name, x.tag))!,
        ...(pick ? { pick } : {}),
        stats: {
          k: x.stats.kills,
          d: x.stats.deaths,
          a: x.stats.assists,
          acs: Math.round(x.stats.score / rounds),
          adr: Math.round(x.stats.damage.dealt / rounds),
          ...(shots ? { hs: Math.round((x.stats.headshots * 100) / shots) } : {}),
          fb: m.rounds.filter((r) => r.first_blood?.puuid === x.puuid).length,
        },
      };
    }),
  };
}

/** Importe les parties de l'événement dans son compte-rendu ; garde les tags et le lien déjà saisis */
export async function importValorantStats(eventId: number): Promise<{ result: ScrimResult; matches: number }> {
  if (!valorantImportConfigured()) throw new ImportError("Ajoute HENRIK_API_KEY dans web/.env.local pour activer l'import Valorant", "not_configured");
  // appelé après le contrôle de l'espace (route) ou par l'import automatique
  const event = getEvent(eventId, null);
  if (!event) throw new ImportError("Événement introuvable", "not_found");
  const team = getTeam(event.team_id, null)!;
  if (gameOfTeam(team.game).id !== "valorant") throw new ImportError("L'import automatique ne marche que pour les équipes Valorant", "not_valorant");
  if (new Date(event.start_at).getTime() > Date.now()) throw new ImportError("Le match n'a pas encore commencé", "too_early");

  // deux scrims le même soir : chaque partie va à l'événement de l'équipe dont le début est le plus proche
  const day = 24 * 3600_000;
  const siblings = listEvents(team.workspace_id, {
    from: new Date(new Date(event.start_at).getTime() - day).toISOString(),
    to: new Date(new Date(event.end_at).getTime() + day).toISOString(),
    teamIds: [team.id],
  }).filter((e) => (COMPETITIVE_TYPES as readonly string[]).includes(e.type));
  const closest = (t: number) =>
    siblings.reduce((best, e) => (Math.abs(new Date(e.start_at).getTime() - t) < Math.abs(new Date(best.start_at).getTime() - t) ? e : best), event).id;
  const matches = (await findTeamMatches(event, team.players)).filter((m) => closest(new Date(m.metadata.started_at).getTime()) === event.id);
  if (!matches.length) {
    const fmt = (t: number) => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: process.env.TIMEZONE ?? "Europe/Paris" });
    throw new ImportError(
      `Aucune partie trouvée entre ${fmt(new Date(event.start_at).getTime() - BEFORE_MS)} et ${fmt(new Date(event.end_at).getTime() + AFTER_MS)} avec au moins 2 joueurs de l'équipe. Les parties mettent parfois quelques minutes à apparaître.`,
      "not_found",
    );
  }
  const maps = matches.map((m) => toMapResult(m, team.players));
  const prev = event.result;
  const raw = {
    scoreUs: maps.filter((m) => m.us > m.them).length,
    scoreThem: maps.filter((m) => m.us < m.them).length,
    maps,
    link: prev?.link ?? null,
    tags: prev?.tags ?? [],
    source: "henrikdev",
  };
  const result = sanitizeResult(raw, getGame("valorant"), team.players.map((p) => p.id))!;
  db().prepare("UPDATE events SET result = ? WHERE id = ?").run(JSON.stringify(result), eventId);
  syncTournamentFromEvent(eventId);
  return { result, matches: matches.length };
}

/* ---------- import automatique après les matchs ---------- */

const RETRY_MS = 10 * 60_000;
const LOOKBACK_MS = 6 * 3600_000;
let running = false;

/**
 * Pour les matchs Valorant terminés depuis 5 min à 6 h sans compte-rendu : on tente l'import,
 * au plus une fois toutes les 10 min par match. Appelé à chaque passage du bot (toutes les minutes).
 */
export async function autoImportValorant() {
  if (running || !valorantImportConfigured()) return;
  running = true;
  try {
    const now = Date.now();
    const types = COMPETITIVE_TYPES.map(() => "?").join(",");
    const due = db()
      .prepare(`SELECT id, team_id FROM events WHERE result IS NULL AND type IN (${types}) AND end_at <= ? AND end_at >= ? ORDER BY end_at DESC LIMIT 5`)
      .all(...COMPETITIVE_TYPES, new Date(now - 5 * 60_000).toISOString(), new Date(now - LOOKBACK_MS).toISOString()) as { id: number; team_id: number }[];
    for (const e of due) {
      const team = getTeam(e.team_id, null);
      if (!team || gameOfTeam(team.game).id !== "valorant" || !team.players.some((p) => p.riot_id)) continue;
      const last = readState(`import:${e.id}`);
      if (last && now - new Date(last.split("|")[0]).getTime() < RETRY_MS) continue;
      try {
        const { matches } = await importValorantStats(e.id);
        touchState(`import:${e.id}`, `${new Date().toISOString()}|ok|${matches}`);
      } catch (err) {
        touchState(`import:${e.id}`, `${new Date().toISOString()}|${(err as Error).message}`);
        // clé refusée ou limite atteinte : inutile d'insister sur les autres matchs
        if (err instanceof ImportError && err.code === "api") break;
      }
    }
  } finally {
    running = false;
  }
}

/** Dernière tentative d'import automatique d'un événement, pour l'afficher sur la page du match */
export function lastImportAttempt(eventId: number) {
  const v = readState(`import:${eventId}`);
  if (!v) return null;
  const [at, status, ...rest] = v.split("|");
  return { at, ok: status === "ok", message: status === "ok" ? null : [status, ...rest].join("|") };
}
