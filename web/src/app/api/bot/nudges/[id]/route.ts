import { after } from "next/server";
import { isBot, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { markNudged, notifyNudge } from "@/lib/nudges";
import { logUsage } from "@/lib/usage";

/** Le bot confirme qu'il a posté la relance ; les joueurs sans réponse la reçoivent aussi sur téléphone */
export async function POST(_req: Request, ctx: RouteContext<"/api/bot/nudges/[id]">) {
  if (!(await isBot())) return unauthorized();
  const id = Number((await ctx.params).id);
  if (markNudged(id)) {
    after(() => notifyNudge(id));
    const row = db().prepare("SELECT t.workspace_id AS ws FROM events e JOIN teams t ON t.id = e.team_id WHERE e.id = ?").get(id) as { ws: number } | undefined;
    logUsage({ ws: row?.ws ?? null, actor: "bot", action: "reminder", detail: "relance de la veille" });
  }
  return Response.json({ ok: true });
}
