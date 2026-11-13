import { managerWorkspace, unauthorized } from "@/lib/auth";
import { CS2_RADARS } from "@/lib/boardContent";

/** Relais des radars CS2 (extraits des fichiers du jeu), pour qu'ils entrent dans l'export PNG */
export async function GET(_req: Request, ctx: RouteContext<"/api/cs2/img/[map]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const file = CS2_RADARS[(await ctx.params).map];
  if (!file) return new Response("Introuvable", { status: 404 });
  const res = await fetch(`https://raw.githubusercontent.com/MurkyYT/cs2-map-icons/main/images/radars/${file}_radar_psd.png`);
  if (!res.ok) return new Response("Introuvable", { status: 404 });
  return new Response(res.body, { headers: { "content-type": "image/png", "cache-control": "private, max-age=86400" } });
}
