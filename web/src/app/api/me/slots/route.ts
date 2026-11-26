import type { NextRequest } from "next/server";
import { badRequest, unauthorized, verifyPlayerToken } from "@/lib/auth";
import { isWeekStart, weekStartOf } from "@/lib/heatmap";
import { playerWeek } from "@/lib/playerPage";
import { applyCells, copyPreviousWeek, getPlayer } from "@/lib/slots";
import { logUsage, playerWorkspace } from "@/lib/usage";
import { readJson } from "@/lib/validate";

/**
 * Grille personnelle d'un joueur, sans compte : le lien signé (?t=…) copié par le staff suffit.
 * Il ne permet de voir et modifier que ses propres créneaux.
 */
function playerFrom(token: string | null) {
  const id = verifyPlayerToken(token);
  return id ? getPlayer(id, null) : null;
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const player = playerFrom(sp.get("t"));
  if (!player) return unauthorized();
  const week = isWeekStart(sp.get("week")) ? sp.get("week")! : weekStartOf(new Date());
  return Response.json(playerWeek(player, week));
}

export async function PUT(req: NextRequest) {
  const player = playerFrom(req.nextUrl.searchParams.get("t"));
  if (!player) return unauthorized();
  const body = await readJson(req);
  if (!isWeekStart(body.week)) return badRequest("Semaine invalide");
  const changed = body.copyPrevious === true ? copyPreviousWeek(player.id, body.week) : applyCells(player.id, body.week, body.cells);
  logUsage({ ws: playerWorkspace(player.id), actor: "player", actorId: player.id, action: "slots" });
  return Response.json({ ok: true, changed });
}
