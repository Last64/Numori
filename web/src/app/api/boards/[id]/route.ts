import { badRequest, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { BOARD_GAMES, getBoard, sanitizeDraft, sanitizePages } from "@/lib/boards";
import { db } from "@/lib/db";
import { readJson, str } from "@/lib/validate";

export async function GET(_req: Request, ctx: RouteContext<"/api/boards/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const board = getBoard(Number((await ctx.params).id), ws);
  return board ? Response.json(board) : notFound("Tableau introuvable");
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/boards/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const board = getBoard(Number((await ctx.params).id), ws);
  if (!board) return notFound("Tableau introuvable");
  const body = await readJson(req);
  const map = body.map === undefined ? board.map : BOARD_GAMES[board.game].maps.find((m) => m === body.map);
  if (!map || (board.kind === "draft" && map !== board.map)) return badRequest("Map inconnue");
  const next = {
    title: body.title === undefined ? board.title : (str(body.title) ?? board.title).slice(0, 80),
    map,
    side: body.side === undefined ? board.side : body.side === "DEF" ? "DEF" : "ATK",
    pages: body.pages === undefined ? board.pages : sanitizePages(body.pages),
    draft: board.kind !== "draft" ? null : body.draft === undefined ? board.draft : sanitizeDraft(body.draft),
  };
  db()
    .prepare("UPDATE boards SET title = ?, map = ?, side = ?, pages = ?, draft = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?")
    .run(next.title, next.map, next.side, JSON.stringify(next.pages), next.draft && JSON.stringify(next.draft), board.id);
  return Response.json(getBoard(board.id, ws));
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/boards/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const res = db().prepare("DELETE FROM boards WHERE id = ? AND workspace_id = ?").run(Number((await ctx.params).id), ws);
  return res.changes ? Response.json({ ok: true }) : notFound("Tableau introuvable");
}
