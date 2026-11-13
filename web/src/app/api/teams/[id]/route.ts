import { badRequest, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { getTeam } from "@/lib/queries";
import { channelProblem } from "@/lib/teamChannel";
import { isColor, isDiscordWebhook, readJson, str } from "@/lib/validate";

export async function GET(_req: Request, ctx: RouteContext<"/api/teams/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const team = getTeam(Number((await ctx.params).id), ws);
  return team ? Response.json(team) : notFound("Équipe introuvable");
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/teams/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const id = Number((await ctx.params).id);
  const team = getTeam(id, ws);
  if (!team) return notFound("Équipe introuvable");
  const body = await readJson(req);
  const next = { ...team };
  if ("discord_channel_id" in body) {
    const channel = str(body.discord_channel_id);
    if (channel && channel !== team.discord_channel_id) {
      const problem = await channelProblem(ws, channel);
      if (problem) return badRequest(problem);
    }
    next.discord_channel_id = channel;
  }
  if ("name" in body) {
    const name = str(body.name);
    if (!name) return badRequest("Le nom de l'équipe est obligatoire");
    if (db().prepare("SELECT 1 FROM teams WHERE name = ? AND id != ? AND workspace_id = ?").get(name, id, ws))
      return badRequest("Une équipe porte déjà ce nom");
    next.name = name;
  }
  if ("game" in body) next.game = str(body.game);
  if ("color" in body && isColor(body.color)) next.color = body.color;
  if ("discord_webhook" in body) {
    const hook = str(body.discord_webhook);
    if (hook && !isDiscordWebhook(hook)) return badRequest("Ce n'est pas un webhook Discord (https://discord.com/api/webhooks/…)");
    next.discord_webhook = hook;
  }
  db()
    .prepare("UPDATE teams SET name = ?, game = ?, color = ?, discord_channel_id = ?, discord_webhook = ? WHERE id = ?")
    .run(next.name, next.game, next.color, next.discord_channel_id, next.discord_webhook, id);
  return Response.json(getTeam(id, ws));
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/teams/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  db().prepare("DELETE FROM teams WHERE id = ? AND workspace_id = ?").run(Number((await ctx.params).id), ws);
  return Response.json({ ok: true });
}
