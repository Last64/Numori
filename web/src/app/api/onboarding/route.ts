import { connection } from "next/server";
import { getWorkspace } from "@/lib/accounts";
import { managerWorkspace, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";

/** Où en est l'espace dans sa mise en route (liste « Pour bien démarrer ») */
export async function GET() {
  await connection();
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const one = (sql: string) => !!db().prepare(sql).get(ws);
  return Response.json({
    team: one("SELECT 1 FROM teams WHERE workspace_id = ?"),
    players: one("SELECT 1 FROM players p JOIN teams t ON t.id = p.team_id WHERE t.workspace_id = ?"),
    bot: !!getWorkspace(ws)?.discord_guild_id,
    channel: one("SELECT 1 FROM teams WHERE workspace_id = ? AND discord_channel_id IS NOT NULL"),
    discord: one("SELECT 1 FROM players p JOIN teams t ON t.id = p.team_id WHERE t.workspace_id = ? AND p.discord_id IS NOT NULL"),
    event: one("SELECT 1 FROM events e JOIN teams t ON t.id = e.team_id WHERE t.workspace_id = ?"),
  });
}
