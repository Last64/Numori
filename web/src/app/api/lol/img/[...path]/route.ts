import { managerWorkspace, unauthorized } from "@/lib/auth";

/** Relais des images Data Dragon (champions, minimap), pour qu'elles entrent dans l'export PNG */
export async function GET(_req: Request, ctx: RouteContext<"/api/lol/img/[...path]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const path = (await ctx.params).path.join("/");
  if (!/^cdn\/\d+\.\d+\.\d+\/img\/(champion|map)\/[A-Za-z0-9]+\.png$/.test(path)) return new Response("Introuvable", { status: 404 });
  const res = await fetch(`https://ddragon.leagueoflegends.com/${path}`);
  if (!res.ok) return new Response("Introuvable", { status: 404 });
  return new Response(res.body, { headers: { "content-type": "image/png", "cache-control": "private, max-age=604800, immutable" } });
}
