import type { NextRequest } from "next/server";
import { badRequest, managerWorkspace, unauthorized } from "@/lib/auth";
import { VOD_CHUNK, appendChunk, getVod } from "@/lib/vods";

/** Un morceau du fichier (8 Mo au plus) : PUT ?offset=<octets déjà reçus>, corps = les octets */
export async function PUT(req: NextRequest, ctx: RouteContext<"/api/vods/[id]/chunk">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const vod = getVod(Number((await ctx.params).id));
  if (!vod || vod.workspace_id !== ws) return Response.json({ error: "VOD introuvable" }, { status: 404 });
  if (Number(req.headers.get("content-length")) > VOD_CHUNK) return badRequest("Morceau trop gros");
  const data = new Uint8Array(await req.arrayBuffer());
  const error = await appendChunk(vod, Number(req.nextUrl.searchParams.get("offset")), data);
  if (error) return Response.json({ error, received: vod.received }, { status: 409 });
  const received = vod.received + data.length;
  return Response.json({ received, ready: received === vod.size });
}
