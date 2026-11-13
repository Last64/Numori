import type { NextRequest } from "next/server";
import { badRequest, managerWorkspace, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { getTeam } from "@/lib/queries";
import { insertTemplate, listTemplates, sanitizeTemplate } from "@/lib/templates";
import { readJson } from "@/lib/validate";

/** La semaine type de l'espace (toutes les équipes) */
export async function GET() {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return Response.json(listTemplates(ws));
}

/** Ajouter un créneau : { team_id, type, title, opponent?, day, start: "HH:MM", minutes } */
export async function POST(req: Request) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const t = sanitizeTemplate(await readJson(req));
  if (!t) return badRequest("Créneau invalide");
  if (!getTeam(t.team_id, ws)) return badRequest("Équipe invalide");
  return Response.json({ id: insertTemplate(t) }, { status: 201 });
}

/**
 * Remplacer la semaine type de certaines équipes (par exemple avec la semaine affichée) :
 * { teamIds: [1, 2], items: [{ team_id, type, title, day, start, minutes }, …] }
 */
export async function PUT(req: Request) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const body = await readJson(req);
  const teamIds = (Array.isArray(body.teamIds) ? body.teamIds : []).map(Number).filter((id) => getTeam(id, ws));
  if (!teamIds.length) return badRequest("Aucune équipe");
  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 200).map(sanitizeTemplate);
  if (items.some((t) => !t || !teamIds.includes(t.team_id))) return badRequest("Créneau invalide");
  db().exec("BEGIN");
  try {
    db().prepare(`DELETE FROM week_templates WHERE team_id IN (${teamIds.map(() => "?").join(",")})`).run(...teamIds);
    for (const t of items) insertTemplate(t!);
    db().exec("COMMIT");
  } catch (err) {
    db().exec("ROLLBACK");
    throw err;
  }
  return Response.json(listTemplates(ws));
}

/** Retirer un créneau : ?id=3 */
export async function DELETE(req: NextRequest) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  db()
    .prepare("DELETE FROM week_templates WHERE id = ? AND team_id IN (SELECT id FROM teams WHERE workspace_id = ?)")
    .run(Number(req.nextUrl.searchParams.get("id")), ws);
  return Response.json({ ok: true });
}
