import { clubFromToken } from "@/lib/calendarLinks";
import { toIcs } from "@/lib/ics";
import { listEvents } from "@/lib/queries";

/** Agenda du club par abonnement (lien secret) : les 30 derniers jours et tout ce qui est à venir */
export async function GET(_req: Request, ctx: RouteContext<"/api/agenda/[token]">) {
  const ws = clubFromToken((await ctx.params).token);
  if (!ws) return new Response("Lien d'agenda invalide ou remplacé", { status: 404 });
  const events = listEvents(ws, { from: new Date(Date.now() - 30 * 86_400_000).toISOString() });
  return new Response(toIcs(events, "Numori"), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=300" },
  });
}
