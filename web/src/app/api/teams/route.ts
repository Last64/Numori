import { badRequest, managerWorkspace, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { getTeam, listTeams } from "@/lib/queries";
import { channelProblem } from "@/lib/teamChannel";
import { isColor, isDiscordWebhook, readJson, str } from "@/lib/validate";

export async function GET() {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return Response.json(listTeams(ws));
}

export async function POST(req: Request) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const body = await readJson(req);
  const name = str(body.name);
  if (!name) return badRequest("Le nom de l'équipe est obligatoire");
  if (db().prepare("SELECT 1 FROM teams WHERE name = ? AND workspace_id = ?").get(name, ws)) return badRequest("Une équipe porte déjà ce nom");
  const channel = str(body.discord_channel_id);
  if (channel) {
    const problem = await channelProblem(ws, channel);
    if (problem) return badRequest(problem);
  }
  const res = db()
    .prepare("INSERT INTO teams (workspace_id, name, game, color, discord_channel_id, discord_webhook) VALUES (?, ?, ?, ?, ?, ?)")
    .run(
      ws,
      name,
      str(body.game),
      isColor(body.color) ? body.color : "#6366f1",
      channel,
      isDiscordWebhook(body.discord_webhook) ? body.discord_webhook.trim() : null,
    );
  return Response.json(getTeam(Number(res.lastInsertRowid), ws), { status: 201 });
}
