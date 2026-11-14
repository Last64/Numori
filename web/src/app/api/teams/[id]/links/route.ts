import { createPlayerToken, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { getTeam } from "@/lib/queries";

/** Les liens perso de tous les joueurs d'une équipe, pour leur envoyer un seul message */
export async function GET(_req: Request, ctx: RouteContext<"/api/teams/[id]/links">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const team = getTeam(Number((await ctx.params).id), ws);
  if (!team) return notFound("Équipe introuvable");
  const base = (process.env.PUBLIC_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const players = [...team.players.filter((p) => !p.is_sub), ...team.players.filter((p) => p.is_sub)];
  return Response.json({
    team: team.name,
    expiresInDays: 90,
    links: players.map((p) => ({ id: p.id, name: p.name, is_sub: !!p.is_sub, url: `${base}/mes-dispos?t=${createPlayerToken(p.id)}` })),
  });
}
