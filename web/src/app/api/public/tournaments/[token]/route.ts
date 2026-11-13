import { getSharedTournament } from "@/lib/tournaments";

/** Lecture publique d'un tournoi partagé (sans connexion) : seulement les noms, les scores et les dates */
export async function GET(_req: Request, ctx: RouteContext<"/api/public/tournaments/[token]">) {
  const t = getSharedTournament((await ctx.params).token);
  if (!t) return Response.json({ error: "Lien inactif" }, { status: 404 });
  return Response.json(t, { headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
}
