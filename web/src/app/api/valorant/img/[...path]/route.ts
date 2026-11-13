import { managerWorkspace, unauthorized } from "@/lib/auth";

/**
 * Relais des images de valorant-api.com (minimaps, agents, compétences).
 * Servies depuis le site, elles peuvent être dessinées dans l'export PNG du tableau.
 * Seuls les fichiers de ce domaine sont relayés.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/valorant/img/[...path]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const path = (await ctx.params).path.join("/");
  if (!/^(maps|agents)\/[0-9a-f-]{36}(\/abilities\/[a-z0-9]+)?\/[a-z0-9]+\.png$/i.test(path)) return new Response("Introuvable", { status: 404 });
  const res = await fetch(`https://media.valorant-api.com/${path}`);
  if (!res.ok) return new Response("Introuvable", { status: 404 });
  return new Response(res.body, { headers: { "content-type": "image/png", "cache-control": "private, max-age=604800, immutable" } });
}
