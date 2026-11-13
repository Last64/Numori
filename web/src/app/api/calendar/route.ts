import type { NextRequest } from "next/server";
import { managerWorkspace, unauthorized } from "@/lib/auth";
import { toIcs } from "@/lib/ics";
import { getEvent, listEvents } from "@/lib/queries";

/**
 * Agenda .ics à importer dans Google Agenda / Apple Calendrier.
 * ?teamIds=1,2 pour certaines équipes, ?event=12 pour un seul événement.
 * Par défaut : les 30 derniers jours et tout ce qui est à venir.
 */
export async function GET(req: NextRequest) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const sp = req.nextUrl.searchParams;
  const eventId = Number(sp.get("event"));
  const teamIds = (sp.get("teamIds") ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  const events = eventId
    ? [getEvent(eventId, ws)].filter((e) => e !== null)
    : listEvents(ws, { from: new Date(Date.now() - 30 * 24 * 3600_000).toISOString(), teamIds });
  const name = eventId && events[0] ? events[0].title : "Numori";
  return new Response(toIcs(events, name), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${eventId ? `evenement-${eventId}` : "numori"}.ics"`,
    },
  });
}
