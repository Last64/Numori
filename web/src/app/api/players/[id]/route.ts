import { badRequest, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { sanitizePool } from "@/lib/boardModel";
import { db } from "@/lib/db";
import { getPlayer } from "@/lib/slots";
import { readJson, riotId, str } from "@/lib/validate";

export async function PATCH(req: Request, ctx: RouteContext<"/api/players/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const id = Number((await ctx.params).id);
  const player = getPlayer(id, ws);
  if (!player) return notFound("Joueur introuvable");
  const body = await readJson(req);
  const next = {
    name: "name" in body ? (str(body.name) ?? player.name) : player.name,
    role: "role" in body ? str(body.role) : player.role,
    discord_id: "discord_id" in body ? str(body.discord_id) : player.discord_id,
    is_sub: "is_sub" in body ? (body.is_sub === true ? 1 : 0) : player.is_sub,
    riot_id: "riot_id" in body ? riotId(body.riot_id) : player.riot_id,
    // LoL : pool de champions, en JSON [{ c: id du champion, t: 1 confort | 2 jouable | 3 en apprentissage }]
    champion_pool: "champion_pool" in body ? JSON.stringify(sanitizePool(body.champion_pool)) : player.champion_pool,
  };
  if ("riot_id" in body && str(body.riot_id) && !next.riot_id) return badRequest("Riot ID invalide : il faut « pseudo#tag », par ex. Zephyr#EUW");
  if (next.discord_id && !/^\d{15,22}$/.test(next.discord_id)) return badRequest("ID Discord invalide : une suite de 17 à 20 chiffres (clic droit sur le joueur, Copier l'identifiant)");
  db()
    .prepare("UPDATE players SET name = ?, role = ?, discord_id = ?, is_sub = ?, riot_id = ?, champion_pool = ? WHERE id = ?")
    .run(next.name, next.role, next.discord_id, next.is_sub, next.riot_id, next.champion_pool, id);
  return Response.json({ ...player, ...next });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/players/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const player = getPlayer(Number((await ctx.params).id), ws);
  if (!player) return notFound("Joueur introuvable");
  db().prepare("DELETE FROM players WHERE id = ?").run(player.id);
  return Response.json({ ok: true });
}
