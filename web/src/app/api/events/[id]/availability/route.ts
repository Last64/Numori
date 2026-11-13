import { badRequest, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { db, type Player } from "@/lib/db";
import { getEvent } from "@/lib/queries";
import { isAvailability, readJson } from "@/lib/validate";

/** Le staff note la réponse d'un joueur : { status: YES|MAYBE|NO|SUB, playerId } */
export async function PUT(req: Request, ctx: RouteContext<"/api/events/[id]/availability">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const event = getEvent(Number((await ctx.params).id), ws);
  if (!event) return notFound("Événement introuvable");
  const body = await readJson(req);
  if (!isAvailability(body.status)) return badRequest("Statut invalide");
  const player = db().prepare("SELECT * FROM players WHERE team_id = ? AND id = ?").get(event.team_id, Number(body.playerId)) as unknown as Player | undefined;
  if (!player) return notFound("Ce joueur ne fait pas partie de l'équipe");
  db()
    .prepare(
      `INSERT INTO availability (event_id, player_id, status) VALUES (?, ?, ?)
       ON CONFLICT(event_id, player_id) DO UPDATE SET status = excluded.status, updated_at = datetime('now')`,
    )
    .run(event.id, player.id, body.status);
  return Response.json({ player: player.name, event: getEvent(event.id, ws) });
}
