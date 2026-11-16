import { managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { getTeam } from "@/lib/queries";
import { regenerateJoinToken, teamJoinToken, teamLinkUrl } from "@/lib/teamLink";

/** Le lien d'équipe, à poster dans le salon Discord (créé à la première demande) */
export async function GET(_req: Request, ctx: RouteContext<"/api/teams/[id]/join-link">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const team = getTeam(Number((await ctx.params).id), ws);
  if (!team) return notFound("Équipe introuvable");
  return Response.json({ url: teamLinkUrl(teamJoinToken(team.id)!) });
}

/** Nouveau lien : l'ancien ne marche plus (lien qui a fuité hors de l'équipe) */
export async function POST(_req: Request, ctx: RouteContext<"/api/teams/[id]/join-link">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const team = getTeam(Number((await ctx.params).id), ws);
  if (!team) return notFound("Équipe introuvable");
  return Response.json({ url: teamLinkUrl(regenerateJoinToken(team.id)) });
}
