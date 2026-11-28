import { isBot, unauthorized } from "@/lib/auth";
import { markMentionSent } from "@/lib/vods";

/** Le bot confirme qu'il a posté la mention */
export async function POST(_req: Request, ctx: RouteContext<"/api/bot/vod-mentions/[id]">) {
  if (!(await isBot())) return unauthorized();
  markMentionSent(Number((await ctx.params).id));
  return Response.json({ ok: true });
}
