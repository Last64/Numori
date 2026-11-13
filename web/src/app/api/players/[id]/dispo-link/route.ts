import { createPlayerToken, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { getPlayer } from "@/lib/slots";

/** Lien personnel d'un joueur vers sa grille de dispos, pour que le staff puisse le lui envoyer */
export async function GET(_req: Request, ctx: RouteContext<"/api/players/[id]/dispo-link">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const player = getPlayer(Number((await ctx.params).id), ws);
  if (!player) return notFound("Joueur introuvable");
  const base = (process.env.PUBLIC_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return Response.json({ url: `${base}/mes-dispos?t=${createPlayerToken(player.id)}`, expiresInDays: 30 });
}
