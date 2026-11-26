import { after } from "next/server";
import { nudgeFlagFor } from "@/lib/nudges";
import { badRequest, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { gameOfTeam, sanitizeDetails } from "@/lib/games";
import { sanitizeAttendance, sanitizeConvened, sanitizeResult } from "@/lib/models";
import { sanitizeStrat } from "@/lib/strat";
import { calledPlayers, notifyConvocation } from "@/lib/push";
import { getEvent, getTeam } from "@/lib/queries";
import { syncTournamentFromEvent } from "@/lib/tournamentSync";
import type { EventType } from "@/lib/constants";
import { isEventType, isoDate, readJson, str } from "@/lib/validate";

export async function GET(_req: Request, ctx: RouteContext<"/api/events/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const event = getEvent(Number((await ctx.params).id), ws);
  return event ? Response.json(event) : notFound("Événement introuvable");
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/events/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const id = Number((await ctx.params).id);
  const event = getEvent(id, ws);
  if (!event) return notFound("Événement introuvable");
  const body = await readJson(req);
  const next = {
    team_id: event.team_id,
    type: event.type as string,
    title: event.title,
    start_at: event.start_at,
    end_at: event.end_at,
    opponent: event.opponent,
    location: event.location,
    notes: event.notes,
  };
  if ("team_id" in body) {
    if (!getTeam(Number(body.team_id), ws)) return badRequest("Équipe invalide");
    next.team_id = Number(body.team_id);
  }
  if ("type" in body) {
    if (!isEventType(body.type)) return badRequest("Type d'événement invalide");
    next.type = body.type;
  }
  if ("title" in body) next.title = str(body.title) ?? next.title;
  if ("start_at" in body) next.start_at = isoDate(body.start_at) ?? next.start_at;
  if ("end_at" in body) next.end_at = isoDate(body.end_at) ?? next.end_at;
  if (next.end_at <= next.start_at) return badRequest("La fin doit être après le début");
  for (const k of ["opponent", "location", "notes"] as const) if (k in body) next[k] = str(body[k]);
  // les champs du jeu dépendent de l'équipe et du type : on les revalide si l'un des trois change
  const game = gameOfTeam(getTeam(next.team_id, ws)!.game);
  const details = sanitizeDetails(game, next.type as EventType, "details" in body ? body.details : event.details);
  const result = "result" in body ? sanitizeResult(body.result, game, getTeam(next.team_id, ws)!.players.map((p) => p.id)) : event.result;
  const strat = "strat" in body ? sanitizeStrat(body.strat) : event.strat;
  const players = getTeam(next.team_id, ws)!.players.map((p) => p.id);
  const attendance = "attendance" in body ? sanitizeAttendance(body.attendance, players) : event.attendance;
  // changer d'équipe remet la convocation par défaut (les titulaires de la nouvelle équipe)
  const convened = "convened" in body ? sanitizeConvened(body.convened, players) : next.team_id === event.team_id ? event.convened : null;
  // si l'horaire change, le rappel Discord repartira
  const resetReminder = next.start_at !== event.start_at ? 0 : event.reminder_sent;
  // et la relance de la veille aussi, sauf si l'événement est maintenant à moins de 25 h
  const nudge = next.start_at !== event.start_at ? nudgeFlagFor(next.start_at) : (event.nudge_sent ?? 0);
  db()
    .prepare(
      `UPDATE events SET team_id = ?, type = ?, title = ?, start_at = ?, end_at = ?, opponent = ?, location = ?, notes = ?, reminder_sent = ?, nudge_sent = ?,
         details = ?, result = ?, strat = ?, attendance = ?, convened = ?
       WHERE id = ?`,
    )
    .run(
      next.team_id,
      next.type,
      next.title,
      next.start_at,
      next.end_at,
      next.opponent,
      next.location,
      next.notes,
      resetReminder,
      nudge,
      JSON.stringify(details),
      result && JSON.stringify(result),
      strat && JSON.stringify(strat),
      attendance && JSON.stringify(attendance),
      convened && JSON.stringify(convened),
      id,
    );
  if ("result" in body) syncTournamentFromEvent(id);
  const updated = getEvent(id, ws)!;
  // nouveaux convoqués : convocation ; déjà convoqués et horaire changé : prévenus du changement
  const before = new Set(calledPlayers(event));
  const now = calledPlayers(updated);
  const added = now.filter((p) => !before.has(p));
  const kept = now.filter((p) => before.has(p));
  after(async () => {
    await notifyConvocation(updated, added, "new");
    if (updated.start_at !== event.start_at) await notifyConvocation(updated, kept, "moved");
  });
  return Response.json(updated);
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/events/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  db().prepare("DELETE FROM events WHERE id = ? AND team_id IN (SELECT id FROM teams WHERE workspace_id = ?)").run(Number((await ctx.params).id), ws);
  return Response.json({ ok: true });
}
