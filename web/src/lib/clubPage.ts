import { db } from "./db";
import { gameOfTeam } from "./games";
import { listEvents, listTeams } from "./queries";
import { normalize } from "./text";

/**
 * Page publique d'un club : /club/<adresse>, activée par le propriétaire depuis Accès.
 * On y montre les équipes, les prochains matchs officiels et tournois, et les derniers résultats.
 * Jamais les scrims ni les entraînements (souvent privés), ni les notes, liens perso ou identifiants Discord.
 * Les pseudos et rôles des joueurs seulement si le club l'a choisi.
 */

const PUBLIC_TYPES = ["MATCH", "TOURNAMENT"];
const RESERVED = new Set(["admin", "api", "app", "numori", "nouveau", "new", "login", "aide", "support"]);

/** Adresse proposée à partir du nom : « Les Ours Esport » → « les-ours-esport » */
export const slugify = (name: string) =>
  normalize(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

export function slugProblem(slug: string, ws: number): string | null {
  if (!/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])?$/.test(slug)) return "L'adresse : 3 à 40 lettres minuscules, chiffres ou tirets";
  if (RESERVED.has(slug)) return "Cette adresse est réservée";
  if (db().prepare("SELECT 1 FROM workspaces WHERE public_slug = ? AND id != ?").get(slug, ws)) return "Cette adresse est déjà prise par un autre club";
  return null;
}

export function publicSettings(ws: number) {
  const w = db().prepare("SELECT name, public_slug, public_roster FROM workspaces WHERE id = ?").get(ws) as { name: string; public_slug: string | null; public_roster: number } | undefined;
  return { enabled: !!w?.public_slug, slug: w?.public_slug ?? slugify(w?.name ?? ""), roster: !!w?.public_roster };
}

export function savePublicSettings(ws: number, s: { slug: string | null; roster: boolean }) {
  db().prepare("UPDATE workspaces SET public_slug = ?, public_roster = ? WHERE id = ?").run(s.slug, s.roster ? 1 : 0, ws);
}

export function clubPage(slug: string) {
  if (!/^[a-z0-9-]{1,40}$/.test(slug)) return null;
  const w = db().prepare("SELECT id, name, public_roster FROM workspaces WHERE public_slug = ?").get(slug) as { id: number; name: string; public_roster: number } | undefined;
  if (!w) return null;
  const now = new Date();
  const teams = listTeams(w.id);
  const name = new Map(teams.map((t) => [t.id, t]));
  const upcoming = listEvents(w.id, { from: now.toISOString(), to: new Date(now.getTime() + 45 * 86400e3).toISOString(), limit: 40 })
    .filter((e) => PUBLIC_TYPES.includes(e.type))
    .slice(0, 12);
  const past = listEvents(w.id, { from: new Date(now.getTime() - 180 * 86400e3).toISOString(), to: now.toISOString() })
    .filter((e) => PUBLIC_TYPES.includes(e.type) && e.result && new Date(e.end_at) <= now)
    .reverse()
    .slice(0, 12);
  const event = (e: (typeof upcoming)[number]) => ({
    id: e.id,
    type: e.type,
    title: e.title,
    start_at: e.start_at,
    opponent: e.opponent,
    team: { name: name.get(e.team_id)?.name ?? "", color: name.get(e.team_id)?.color ?? "#94a3b8" },
    result: e.result ? { outcome: e.result.outcome, scoreUs: e.result.scoreUs, scoreThem: e.result.scoreThem } : null,
  });
  return {
    name: w.name,
    teams: teams.map((t) => ({
      id: t.id,
      name: t.name,
      color: t.color,
      game: gameOfTeam(t.game).id,
      players: w.public_roster ? t.players.map((p) => ({ name: p.name, role: p.role, sub: !!p.is_sub })) : null,
    })),
    upcoming: upcoming.map(event),
    results: past.map(event),
  };
}
export type ClubPage = NonNullable<ReturnType<typeof clubPage>>;
