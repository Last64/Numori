import { getWorkspace } from "./accounts";
import { db } from "./db";

export type OnboardingProgress = { team: boolean; players: boolean; bot: boolean; channel: boolean; discord: boolean; event: boolean; link: boolean };

/** Où en est l'espace dans sa mise en route (liste « Pour bien démarrer ») */
export function onboardingProgress(ws: number): OnboardingProgress {
  const one = (sql: string) => !!db().prepare(sql).get(ws);
  return {
    team: one("SELECT 1 FROM teams WHERE workspace_id = ?"),
    players: one("SELECT 1 FROM players p JOIN teams t ON t.id = p.team_id WHERE t.workspace_id = ?"),
    bot: !!getWorkspace(ws)?.discord_guild_id,
    channel: one("SELECT 1 FROM teams WHERE workspace_id = ? AND discord_channel_id IS NOT NULL"),
    discord: one("SELECT 1 FROM players p JOIN teams t ON t.id = p.team_id WHERE t.workspace_id = ? AND p.discord_id IS NOT NULL"),
    event: one("SELECT 1 FROM events e JOIN teams t ON t.id = e.team_id WHERE t.workspace_id = ?"),
    link: one("SELECT 1 FROM teams WHERE workspace_id = ? AND join_token IS NOT NULL"),
  };
}
