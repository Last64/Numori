import { badRequest, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { getTeam } from "@/lib/queries";
import { readJson, riotId, str } from "@/lib/validate";

export async function POST(req: Request, ctx: RouteContext<"/api/teams/[id]/players">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const teamId = Number((await ctx.params).id);
  if (!getTeam(teamId, ws)) return notFound("Équipe introuvable");
  const body = await readJson(req);
  const name = str(body.name);
  if (!name) return badRequest("Le pseudo du joueur est obligatoire");
  db()
    .prepare("INSERT INTO players (team_id, name, role, discord_id, is_sub, riot_id) VALUES (?, ?, ?, ?, ?, ?)")
    .run(teamId, name, str(body.role), str(body.discord_id), body.is_sub === true ? 1 : 0, riotId(body.riot_id));
  return Response.json(getTeam(teamId, ws), { status: 201 });
}
