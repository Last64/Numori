import type { NextRequest } from "next/server";
import { badRequest, unauthorized } from "@/lib/auth";
import { isWeekStart, weekStartOf } from "@/lib/heatmap";
import { playerDiscordId, playerProfiles } from "@/lib/playerSpace";
import { applyCells, copyPreviousWeek, playerSlots } from "@/lib/slots";
import { logUsage, playerWorkspace } from "@/lib/usage";
import { readJson } from "@/lib/validate";

/**
 * Dispos de l'espace joueur : une seule grille pour toutes ses équipes.
 * Lecture : la grille de sa première équipe (les autres reçoivent les mêmes cases à chaque modification).
 * Écriture : appliquée à chacune de ses fiches joueur.
 */
export async function GET(req: NextRequest) {
  const discordId = await playerDiscordId();
  if (!discordId) return unauthorized();
  const profiles = playerProfiles(discordId);
  const week = isWeekStart(req.nextUrl.searchParams.get("week")) ? req.nextUrl.searchParams.get("week")! : weekStartOf(new Date());
  return Response.json({ week, teams: profiles.length, slots: profiles[0] ? playerSlots(profiles[0].id, week) : [] });
}

export async function PUT(req: NextRequest) {
  const discordId = await playerDiscordId();
  if (!discordId) return unauthorized();
  const profiles = playerProfiles(discordId);
  if (!profiles.length) return badRequest("Aucune équipe n'est reliée à ce compte Discord");
  const body = await readJson(req);
  if (!isWeekStart(body.week)) return badRequest("Semaine invalide");
  let changed = 0;
  for (const p of profiles) {
    const n = body.copyPrevious === true ? copyPreviousWeek(p.id, body.week) : applyCells(p.id, body.week, body.cells);
    if (p === profiles[0]) changed = Number(n);
  }
  logUsage({ ws: playerWorkspace(profiles[0].id), actor: "player", actorId: profiles[0].id, action: "slots" });
  return Response.json({ ok: true, changed });
}
