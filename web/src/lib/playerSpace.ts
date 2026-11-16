import { cookies } from "next/headers";
import { createPlayerToken, sign, unsign } from "./auth";
import { db, type Player } from "./db";
import { gameOfTeam } from "./games";
import { playerEvents } from "./playerPage";

/**
 * Espace joueur : un joueur se connecte avec Discord (sans mot de passe) et retrouve toutes ses équipes,
 * même dans plusieurs clubs : ses convocations, et ses dispos remplies une seule fois pour toutes.
 * Facultatif : le lien d'équipe et les liens perso marchent toujours sans compte.
 * La session ne contient que l'identifiant Discord, signé ; les équipes sont celles où cet identifiant est inscrit.
 */

export const PLAYER_COOKIE = "numori_player";
const DAYS = 90;

export async function startPlayerSession(discordId: string) {
  const value = sign(`player:${discordId}:${Date.now() + DAYS * 86_400_000}`);
  (await cookies()).set(PLAYER_COOKIE, value, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: DAYS * 86_400, path: "/" });
}

export async function endPlayerSession() {
  (await cookies()).delete(PLAYER_COOKIE);
}

/** L'identifiant Discord du joueur connecté, ou null */
export async function playerDiscordId(): Promise<string | null> {
  const raw = unsign((await cookies()).get(PLAYER_COOKIE)?.value);
  const m = raw?.match(/^player:(\d{15,22}):(\d+)$/);
  return m && Number(m[2]) > Date.now() ? m[1] : null;
}

/** Les fiches joueur reliées à ce compte Discord, avec l'équipe et le club */
export function playerProfiles(discordId: string) {
  return db()
    .prepare(
      `SELECT p.*, t.name AS team_name, t.color AS team_color, t.game AS team_game, w.name AS club
       FROM players p JOIN teams t ON t.id = p.team_id JOIN workspaces w ON w.id = t.workspace_id
       WHERE p.discord_id = ? ORDER BY w.name, t.name`,
    )
    .all(discordId) as unknown as (Player & { team_name: string; team_color: string; team_game: string | null; club: string })[];
}

/** Ce que montre la page : une carte par équipe (lien perso neuf, prochains événements) */
export function playerSpace(discordId: string) {
  return playerProfiles(discordId).map((p) => ({
    playerId: p.id,
    name: p.name,
    sub: !!p.is_sub,
    team: { name: p.team_name, color: p.team_color, game: gameOfTeam(p.team_game).id },
    club: p.club,
    token: createPlayerToken(p.id),
    events: playerEvents(p),
  }));
}
export type PlayerSpaceTeam = ReturnType<typeof playerSpace>[number];
