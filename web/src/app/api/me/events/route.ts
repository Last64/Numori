import { after, type NextRequest } from "next/server";
import { notifyStaffAbsence } from "@/lib/push";
import { badRequest, notFound, unauthorized, verifyPlayerToken } from "@/lib/auth";
import { db } from "@/lib/db";
import { playerEvents } from "@/lib/playerPage";
import { getEvent } from "@/lib/queries";
import { getPlayer } from "@/lib/slots";
import { logUsage, playerWorkspace } from "@/lib/usage";
import { isAvailability, readJson } from "@/lib/validate";

/**
 * Prochains événements de l'équipe d'un joueur, et sa réponse pour chacun.
 * Même lien signé (?t=…) que la grille de dispos : le joueur ne répond que pour lui.
 */
function playerFrom(token: string | null) {
  const id = verifyPlayerToken(token);
  return id ? getPlayer(id, null) : null;
}

export async function GET(req: NextRequest) {
  const player = playerFrom(req.nextUrl.searchParams.get("t"));
  if (!player) return unauthorized();
  return Response.json(playerEvents(player));
}

export async function PUT(req: NextRequest) {
  const player = playerFrom(req.nextUrl.searchParams.get("t"));
  if (!player) return unauthorized();
  const body = await readJson(req);
  if (!isAvailability(body.status)) return badRequest("Statut invalide");
  const event = getEvent(Number(body.eventId), null);
  // seulement les événements à venir de sa propre équipe
  if (!event || event.team_id !== player.team_id) return notFound("Événement introuvable");
  if (new Date(event.end_at) < new Date()) return badRequest("Cet événement est terminé");
  const before = event.availability.find((a) => a.player_id === player.id)?.status ?? null;
  db()
    .prepare(
      `INSERT INTO availability (event_id, player_id, status) VALUES (?, ?, ?)
       ON CONFLICT(event_id, player_id) DO UPDATE SET status = excluded.status, updated_at = datetime('now')`,
    )
    .run(event.id, player.id, body.status);
  logUsage({ ws: playerWorkspace(player.id), actor: "player", actorId: player.id, action: "answer", detail: body.status });
  // absent ou seulement remplaçant : le staff est prévenu (une fois par changement de réponse)
  if ((body.status === "NO" || body.status === "SUB") && before !== body.status) {
    const status = body.status;
    after(() => notifyStaffAbsence(event, player.name, status));
  }
  return Response.json({ ok: true });
}
