import type { NextRequest } from "next/server";
import { badRequest, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { gameOfTeam, requiredPlayers } from "@/lib/games";
import { isWeekStart, weekStartOf } from "@/lib/heatmap";
import { getTeam, listEvents } from "@/lib/queries";
import { applyCells, copyPreviousWeek, getPlayer, teamSlots } from "@/lib/slots";
import { readJson } from "@/lib/validate";

/** Grille d'une équipe pour une semaine : ?teamId=1&week=2026-11-02 */
export async function GET(req: NextRequest) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const sp = req.nextUrl.searchParams;
  const team = getTeam(Number(sp.get("teamId")), ws);
  if (!team) return notFound("Équipe introuvable");
  const week = isWeekStart(sp.get("week")) ? sp.get("week")! : weekStartOf(new Date());
  const starters = team.players.filter((p) => !p.is_sub).length;
  // événements de l'équipe autour de la semaine (avec une marge pour les fuseaux) : leurs créneaux ne sont pas proposés
  const from = new Date(`${week}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - 1);
  const to = new Date(from);
  to.setUTCDate(to.getUTCDate() + 9);
  const events = listEvents(ws, { from: from.toISOString(), to: to.toISOString(), teamIds: [team.id] }).map((e) => ({
    id: e.id,
    title: e.title,
    start_at: e.start_at,
    end_at: e.end_at,
  }));
  return Response.json({
    week,
    required: requiredPlayers(gameOfTeam(team.game), {}, starters),
    players: team.players,
    slots: teamSlots(team.id, week),
    events,
  });
}

/** Le staff remplit pour un joueur : { playerId, week, cells: [{ day, slot, status|null }] } ou { playerId, week, copyPrevious: true } */
export async function PUT(req: Request) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const body = await readJson(req);
  const player = getPlayer(Number(body.playerId), ws);
  if (!player) return notFound("Joueur introuvable");
  if (!isWeekStart(body.week)) return badRequest("Semaine invalide (un lundi au format AAAA-MM-JJ)");
  const changed = body.copyPrevious === true ? copyPreviousWeek(player.id, body.week) : applyCells(player.id, body.week, body.cells);
  return Response.json({ ok: true, changed });
}
