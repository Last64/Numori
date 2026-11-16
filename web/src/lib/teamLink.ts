import crypto from "node:crypto";
import { db } from "./db";
import { gameOfTeam } from "./games";
import { SITE_URL } from "./siteUrl";

/**
 * Lien d'équipe : /equipe/<jeton>, un seul lien que le staff poste dans le salon Discord.
 * Chaque joueur y choisit son pseudo et arrive sur sa page perso. Un joueur qui a un identifiant Discord
 * doit le confirmer avec Discord : un coéquipier ne peut pas répondre à sa place.
 * Le staff peut changer le lien à tout moment ; l'ancien ne marche plus.
 */

const newToken = () => crypto.randomBytes(18).toString("base64url");
export const teamLinkUrl = (token: string) => `${SITE_URL}/equipe/${token}`;

/** Le jeton de l'équipe, créé à la première demande */
export function teamJoinToken(teamId: number) {
  const row = db().prepare("SELECT join_token FROM teams WHERE id = ?").get(teamId) as { join_token: string | null } | undefined;
  if (!row) return null;
  if (row.join_token) return row.join_token;
  return regenerateJoinToken(teamId);
}

export function regenerateJoinToken(teamId: number) {
  const token = newToken();
  db().prepare("UPDATE teams SET join_token = ? WHERE id = ?").run(token, teamId);
  return token;
}

/** Ce que montre la page du lien : le nom de l'équipe et les pseudos, rien d'autre */
export function teamByJoinToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return null;
  const team = db().prepare("SELECT id, name, color, game FROM teams WHERE join_token = ?").get(token) as { id: number; name: string; color: string; game: string | null } | undefined;
  if (!team) return null;
  const players = db()
    .prepare("SELECT id, name, is_sub, discord_id IS NOT NULL AS discord FROM players WHERE team_id = ? ORDER BY is_sub, name COLLATE NOCASE")
    .all(team.id) as { id: number; name: string; is_sub: number; discord: number }[];
  return {
    id: team.id,
    name: team.name,
    color: team.color,
    game: gameOfTeam(team.game).id,
    players: players.map((p) => ({ id: p.id, name: p.name, sub: !!p.is_sub, discord: !!p.discord })),
  };
}
