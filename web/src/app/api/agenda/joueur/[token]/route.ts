import { playerFromCalendarToken } from "@/lib/calendarLinks";
import { toIcs } from "@/lib/ics";
import { getTeam, listEvents } from "@/lib/queries";
import { getPlayer } from "@/lib/slots";

/** Agenda d'un joueur par abonnement : les événements de son équipe */
export async function GET(_req: Request, ctx: RouteContext<"/api/agenda/joueur/[token]">) {
  const playerId = playerFromCalendarToken((await ctx.params).token);
  const player = playerId ? getPlayer(playerId, null) : null;
  if (!player) return new Response("Lien d'agenda invalide", { status: 404 });
  const team = getTeam(player.team_id, null)!;
  const events = listEvents(team.workspace_id, { from: new Date(Date.now() - 30 * 86_400_000).toISOString(), teamIds: [team.id] });
  return new Response(toIcs(events, `${team.name} · Numori`), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=300" },
  });
}
