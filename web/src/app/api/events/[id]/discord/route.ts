import { badRequest, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { announceMessage, subCallMessage, subMentionIds } from "@/lib/discordMessage";
import { getGame } from "@/lib/games";
import { canCallSub, rosterStatus } from "@/lib/models";
import { getEvent, getTeam } from "@/lib/queries";
import { readJson } from "@/lib/validate";

/**
 * Body : { kind: "announce" | "sub", send?: boolean }
 * Renvoie toujours le message ; avec send, le poste aussi sur le webhook de l'équipe.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/events/[id]/discord">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const event = getEvent(Number((await ctx.params).id), ws);
  if (!event) return notFound("Événement introuvable");
  const team = getTeam(event.team_id, ws)!;
  const body = await readJson(req);
  const roster = rosterStatus(getGame(event.game), event.details, team.players, event.availability);

  let content: string;
  let mentions: string[] = [];
  if (body.kind === "sub") {
    if (!canCallSub(event, roster)) return badRequest("L'appel sub s'ouvre quand un titulaire est absent moins de 2 h avant le début.");
    content = subCallMessage(event, roster);
    mentions = subMentionIds(roster);
  } else {
    content = announceMessage(event, roster);
  }

  if (body.send === true) {
    if (!team.discord_webhook) return badRequest("Ajoute le webhook Discord de l'équipe dans l'onglet Équipes.");
    const res = await fetch(`${team.discord_webhook}?wait=true`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // seules les personnes appelées sont notifiées, jamais @everyone
      body: JSON.stringify({ content: content.slice(0, 2000), username: "Numori", allowed_mentions: { parse: [], users: mentions } }),
    }).catch(() => null);
    if (!res?.ok) return Response.json({ error: `Discord a refusé le message (${res?.status ?? "réseau"})` }, { status: 502 });
  }
  return Response.json({ content, sent: body.send === true });
}
