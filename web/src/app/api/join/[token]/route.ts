import type { NextRequest } from "next/server";
import { createPlayerToken } from "@/lib/auth";
import { teamByJoinToken } from "@/lib/teamLink";

/**
 * Un joueur choisit son pseudo sur la page du lien d'équipe.
 * Sans Discord relié : directement sa page perso. Avec Discord : il le confirme d'abord (un coéquipier ne peut pas répondre à sa place).
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/join/[token]">) {
  const { token } = await ctx.params;
  const team = teamByJoinToken(token);
  const player = team?.players.find((p) => p.id === Number(req.nextUrl.searchParams.get("p")));
  const to = (path: string) => new Response(null, { status: 303, headers: { Location: path } });
  if (!team || !player) return to(`/equipe/${encodeURIComponent(token)}`);
  if (player.discord) return to("/api/auth/discord/start?mode=recover");
  return to(`/mes-dispos?t=${createPlayerToken(player.id)}`);
}
