import { after } from "next/server";
import { isBot, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { notifyReminder } from "@/lib/push";
import { getEvent } from "@/lib/queries";

/** Le bot confirme qu'il a envoyé le rappel ; les joueurs convoqués le reçoivent aussi sur téléphone */
export async function POST(_req: Request, ctx: RouteContext<"/api/bot/reminders/[id]">) {
  if (!(await isBot())) return unauthorized();
  const id = Number((await ctx.params).id);
  const res = db().prepare("UPDATE events SET reminder_sent = 1 WHERE id = ? AND reminder_sent = 0").run(id);
  const event = res.changes ? getEvent(id, null) : null;
  if (event) after(() => notifyReminder(event));
  return Response.json({ ok: true });
}
