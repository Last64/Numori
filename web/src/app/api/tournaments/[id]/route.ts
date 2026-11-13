import { randomBytes } from "node:crypto";
import { badRequest, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { getEvent } from "@/lib/queries";
import { getTournament, propagate, roundLabel, saveMatches, score } from "@/lib/tournaments";
import { syncEventFromTournament } from "@/lib/tournamentSync";
import { isoDate, readJson, str } from "@/lib/validate";

export async function GET(_req: Request, ctx: RouteContext<"/api/tournaments/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const t = getTournament(Number((await ctx.params).id), ws);
  return t ? Response.json(t) : notFound("Tournoi introuvable");
}

/**
 * Body, au choix :
 * - { name?, starts_on? } : renommer, changer la date
 * - { score: { matchId, sa, sb } } : saisir un résultat (le tableau avance tout seul)
 * - { schedule: { matchId, start_at, minutes } } : mettre un match de notre équipe au planning
 */
export async function PATCH(req: Request, ctx: RouteContext<"/api/tournaments/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const t = getTournament(Number((await ctx.params).id), ws);
  if (!t) return notFound("Tournoi introuvable");
  const body = await readJson(req);

  if (body.name !== undefined || body.starts_on !== undefined) {
    const name = body.name === undefined ? t.name : (str(body.name)?.slice(0, 80) ?? t.name);
    const startsOn = body.starts_on === undefined ? t.starts_on : typeof body.starts_on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.starts_on) ? body.starts_on : null;
    db().prepare("UPDATE tournaments SET name = ?, starts_on = ? WHERE id = ?").run(name, startsOn, t.id);
  }

  // lien public : un jeton aléatoire, ou plus rien pour le couper
  if (body.share !== undefined) {
    const token = body.share === true ? (t.share_token ?? randomBytes(18).toString("base64url")) : null;
    db().prepare("UPDATE tournaments SET share_token = ? WHERE id = ?").run(token, t.id);
  }

  const s = body.score as { matchId?: unknown; sa?: unknown; sb?: unknown } | undefined;
  if (s) {
    const m = t.matches.find((x) => x.id === s.matchId);
    if (!m || m.bye) return badRequest("Match introuvable");
    if (!m.a || !m.b) return badRequest("L'affiche de ce match n'est pas encore connue");
    m.sa = score(s.sa);
    m.sb = score(s.sb);
    if ((m.sa === null) !== (m.sb === null)) return badRequest("Il faut les deux scores");
    if (t.format === "single" && m.sa !== null && m.sa === m.sb) return badRequest("Pas d'égalité en élimination directe : il faut un vainqueur");
    const matches = t.format === "single" ? propagate(t.matches) : t.matches;
    saveMatches(t.id, matches);
    // les matchs dont l'affiche ou le score a changé, y compris ceux remis à zéro plus loin dans le tableau
    for (const x of matches) if (x.event_id) syncEventFromTournament(t, x);
  }

  const sc = body.schedule as { matchId?: unknown; start_at?: unknown; minutes?: unknown } | undefined;
  if (sc) {
    const m = t.matches.find((x) => x.id === sc.matchId);
    const ours = t.participants.find((p) => p.ours);
    if (!m || !ours || (m.a !== ours.id && m.b !== ours.id)) return badRequest("Seuls les matchs de ton équipe vont au planning");
    if (!t.team_id) return badRequest("Ce tournoi n'est lié à aucune de tes équipes");
    const opponent = t.participants.find((p) => p.id === (m.a === ours.id ? m.b : m.a));
    if (!opponent) return badRequest("L'adversaire n'est pas encore connu");
    const start = isoDate(sc.start_at);
    if (!start) return badRequest("Date invalide");
    const minutes = Math.min(600, Math.max(30, Math.round(Number(sc.minutes)) || 60 * t.best_of));
    const end = new Date(new Date(start).getTime() + minutes * 60_000).toISOString();
    const rounds = Math.max(...t.matches.map((x) => x.round)) + 1;
    const title = `${t.name} · ${roundLabel(t.format, m.round, rounds)}`;
    if (m.event_id && getEvent(m.event_id, ws)) {
      db().prepare("UPDATE events SET start_at = ?, end_at = ?, opponent = ?, title = ? WHERE id = ?").run(start, end, opponent.name, title, m.event_id);
    } else {
      const res = db()
        .prepare("INSERT INTO events (team_id, type, title, start_at, end_at, opponent, location, notes, details) VALUES (?, 'TOURNAMENT', ?, ?, ?, ?, NULL, ?, '{}')")
        .run(t.team_id, title, start, end, opponent.name, `Best of ${t.best_of}`);
      m.event_id = Number(res.lastInsertRowid);
    }
    m.at = start;
    saveMatches(t.id, t.matches);
    syncEventFromTournament(t, m);
  }

  return Response.json(getTournament(t.id, ws));
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/tournaments/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const res = db().prepare("DELETE FROM tournaments WHERE id = ? AND workspace_id = ?").run(Number((await ctx.params).id), ws);
  return res.changes ? Response.json({ ok: true }) : notFound("Tournoi introuvable");
}
