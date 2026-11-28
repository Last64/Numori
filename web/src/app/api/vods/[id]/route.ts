import { badRequest, managerWorkspace, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { readJson, str } from "@/lib/validate";
import { deleteVod, getVod, listNotes, vodPlayers } from "@/lib/vods";

const notFound = () => Response.json({ error: "VOD introuvable" }, { status: 404 });

async function staffVod(ctx: RouteContext<"/api/vods/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return { error: unauthorized() };
  const vod = getVod(Number((await ctx.params).id));
  return vod && vod.workspace_id === ws ? { vod } : { error: notFound() };
}

/** Une VOD, ses remarques et les joueurs à mentionner */
export async function GET(_req: Request, ctx: RouteContext<"/api/vods/[id]">) {
  const r = await staffVod(ctx);
  if (!r.vod) return r.error;
  return Response.json({ vod: r.vod, notes: listNotes(r.vod.id), players: vodPlayers(r.vod).map(({ id, name }) => ({ id, name })) });
}

/** Renommer : { title } */
export async function PATCH(req: Request, ctx: RouteContext<"/api/vods/[id]">) {
  const r = await staffVod(ctx);
  if (!r.vod) return r.error;
  const title = str((await readJson(req)).title);
  if (!title) return badRequest("Le titre ne peut pas être vide");
  db().prepare("UPDATE vods SET title = ? WHERE id = ?").run(title.slice(0, 120), r.vod.id);
  return Response.json({ ok: true });
}

/** Supprimer la vidéo et ses remarques */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/vods/[id]">) {
  const r = await staffVod(ctx);
  if (!r.vod) return r.error;
  deleteVod(r.vod);
  return Response.json({ ok: true });
}
