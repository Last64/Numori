import fs from "node:fs";
import { Readable } from "node:stream";
import type { NextRequest } from "next/server";
import { managerWorkspace, verifyPlayerToken } from "@/lib/auth";
import { playerDiscordId } from "@/lib/playerSpace";
import { getVod, vodPath, vodViewer } from "@/lib/vods";

/**
 * La vidéo elle-même, par plages d'octets (Range) pour que le lecteur puisse sauter à n'importe quel moment.
 * Staff du club, joueur de l'équipe avec son jeton (?t=), ou joueur connecté avec Discord.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/vods/[id]/file">) {
  const vod = getVod(Number((await ctx.params).id));
  const who = { ws: await managerWorkspace(), playerId: verifyPlayerToken(req.nextUrl.searchParams.get("t")), discordId: await playerDiscordId() };
  if (!vod || !vod.ready || !vodViewer(vod, who)) return new Response("Introuvable", { status: 404 });

  const size = vod.size;
  const headers: Record<string, string> = {
    "Content-Type": vod.mime,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "Content-Disposition": "inline",
  };
  const m = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  let start = 0;
  let end = size - 1;
  if (m && (m[1] || m[2])) {
    if (m[1]) {
      start = Number(m[1]);
      if (m[2]) end = Math.min(Number(m[2]), size - 1);
    } else start = Math.max(0, size - Number(m[2]));
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  const partial = !!m && (!!m[1] || !!m[2]);
  const stream = Readable.toWeb(fs.createReadStream(vodPath(vod), { start, end })) as ReadableStream;
  headers["Content-Length"] = String(end - start + 1);
  if (partial) headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
  return new Response(stream, { status: partial ? 206 : 200, headers });
}
