import { after, type NextRequest } from "next/server";
import { nudgeFlagFor } from "@/lib/nudges";
import { badRequest, getSession, managerWorkspace, unauthorized } from "@/lib/auth";
import { logUsage } from "@/lib/usage";
import { db } from "@/lib/db";
import { gameOfTeam, sanitizeDetails } from "@/lib/games";
import { sanitizeConvened, sanitizeResult } from "@/lib/models";
import { sanitizeStrat } from "@/lib/strat";
import { calledPlayers, notifyConvocation } from "@/lib/push";
import { getEvent, getTeam, listEvents } from "@/lib/queries";
import { isEventType, isoDate, readJson, str } from "@/lib/validate";

export async function GET(req: NextRequest) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const sp = req.nextUrl.searchParams;
  const teamIds = (sp.get("teamIds") ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  const limit = Number(sp.get("limit")) || undefined;
  return Response.json(
    listEvents(ws, { from: isoDate(sp.get("from")) ?? undefined, to: isoDate(sp.get("to")) ?? undefined, teamIds, limit }),
  );
}

export async function POST(req: Request) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const body = await readJson(req);
  const teamId = Number(body.team_id);
  const team = getTeam(teamId, ws);
  if (!team) return badRequest("Équipe invalide");
  if (!isEventType(body.type)) return badRequest("Type d'événement invalide");
  const start = isoDate(body.start_at);
  const end = isoDate(body.end_at);
  if (!start || !end) return badRequest("Dates invalides");
  if (end <= start) return badRequest("La fin doit être après le début");
  const details = sanitizeDetails(gameOfTeam(team.game), body.type, body.details);
  const result = sanitizeResult(body.result, gameOfTeam(team.game), team.players.map((p) => p.id));
  const strat = sanitizeStrat(body.strat);
  const convened = sanitizeConvened(body.convened, team.players.map((p) => p.id));

  // répétition : les créneaux suivants sont calculés par le navigateur (heure locale, changements d'heure compris)
  const repeat = Array.isArray(body.repeat) ? body.repeat : [];
  if (repeat.length > MAX_REPEAT) return badRequest(`${MAX_REPEAT} répétitions au maximum`);
  const slots: [string, string][] = [[start, end]];
  for (const r of repeat) {
    const s = isoDate((r as { start_at?: unknown })?.start_at);
    const e = isoDate((r as { end_at?: unknown })?.end_at);
    if (!s || !e || e <= s) return badRequest("Répétition invalide");
    slots.push([s, e]);
  }

  const insert = db().prepare(
    "INSERT INTO events (team_id, type, title, start_at, end_at, opponent, location, notes, details, result, strat, convened) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  const ids: number[] = [];
  db().exec("BEGIN");
  try {
    for (const [s, e] of slots) {
      const res = insert.run(
        teamId,
        body.type,
        str(body.title) ?? defaultTitle(body.type, str(body.opponent)),
        s,
        e,
        str(body.opponent),
        str(body.location),
        str(body.notes),
        JSON.stringify(details),
        // le compte-rendu ne concerne que le premier créneau
        ids.length === 0 && result ? JSON.stringify(result) : null,
        strat && JSON.stringify(strat),
        convened && JSON.stringify(convened),
      );
      ids.push(Number(res.lastInsertRowid));
      // convoqués à moins de 25 h : pas de relance de la veille juste après la convocation
      if (nudgeFlagFor(s)) db().prepare("UPDATE events SET nudge_sent = 1 WHERE id = ?").run(res.lastInsertRowid);
    }
    db().exec("COMMIT");
  } catch (err) {
    db().exec("ROLLBACK");
    throw err;
  }
  const created = getEvent(ids[0], ws)!;
  const session = await getSession();
  logUsage({ ws, actor: session?.kind === "user" ? (session.support ? "admin" : "staff") : "site", actorId: session?.kind === "user" ? session.user.id : null, action: "event", detail: String(ids.length) });
  // notification aux joueurs convoqués qui ont activé les notifications (après la réponse, sans la retarder)
  after(() => notifyConvocation(created, calledPlayers(created), "new", ids.length));
  return Response.json(created, { status: 201, headers: { "X-Created-Count": String(ids.length) } });
}

const MAX_REPEAT = 15;

function defaultTitle(type: string, opponent: string | null) {
  const labels: Record<string, string> = {
    MATCH: "Match",
    TOURNAMENT: "Tournoi",
    TRAINING: "Entraînement",
    SCRIM: "Scrim",
    VOD_REVIEW: "VOD review",
    PHYSICAL: "Prépa physique",
    MEETING: "Réunion",
    OTHER: "Événement",
  };
  return opponent ? `${labels[type]} vs ${opponent}` : labels[type];
}
