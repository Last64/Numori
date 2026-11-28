import { after, type NextRequest } from "next/server";
import { badRequest, getSession, managerWorkspace, unauthorized } from "@/lib/auth";
import { readJson } from "@/lib/validate";
import { addNote, deleteNote, getVod, notifyMentions } from "@/lib/vods";

async function staffVod(ctx: RouteContext<"/api/vods/[id]/notes">) {
  const ws = await managerWorkspace();
  const vod = ws ? getVod(Number((await ctx.params).id)) : null;
  return vod && vod.workspace_id === ws ? vod : null;
}

/** Nouvelle remarque : { at (secondes), text, mentions: [playerId] } ; les joueurs mentionnés sont prévenus */
export async function POST(req: Request, ctx: RouteContext<"/api/vods/[id]/notes">) {
  const session = await getSession();
  const vod = await staffVod(ctx);
  if (!session || !vod) return unauthorized();
  const body = await readJson(req);
  const author = session.kind === "user" ? session.user.name : "Staff";
  const note = addNote(vod, Number(body.at), String(body.text ?? ""), author, body.mentions);
  if (typeof note === "string") return badRequest(note);
  if (note.mentions.length) after(() => notifyMentions(vod, note));
  return Response.json(note, { status: 201 });
}

/** Retirer une remarque : ?note=<id> */
export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/vods/[id]/notes">) {
  const vod = await staffVod(ctx);
  if (!vod) return unauthorized();
  deleteNote(vod, Number(req.nextUrl.searchParams.get("note")));
  return Response.json({ ok: true });
}
