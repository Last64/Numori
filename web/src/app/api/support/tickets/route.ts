import type { NextRequest } from "next/server";
import { badRequest, managerWorkspace, unauthorized } from "@/lib/auth";
import { getEvent, getTeam } from "@/lib/queries";
import { CATEGORY_INFO, isCategory, isPriority, isTicketStatus } from "@/lib/support";
import { createTicket, listTickets, ticketCounts } from "@/lib/tickets";
import { readJson, str } from "@/lib/validate";

/** ?status=OPEN,IN_PROGRESS &category=BUG &priority=HIGH,CRITICAL &teamId=1 &q=texte */
export async function GET(req: NextRequest) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const sp = req.nextUrl.searchParams;
  const split = (k: string) => (sp.get(k) ?? "").split(",").filter(Boolean);
  return Response.json({
    tickets: listTickets(ws, {
      status: split("status").filter(isTicketStatus),
      priority: split("priority").filter(isPriority),
      category: isCategory(sp.get("category")) ? sp.get("category")! : undefined,
      teamId: Number(sp.get("teamId")) || undefined,
      q: sp.get("q") ?? undefined,
    }),
    counts: ticketCounts(ws),
  });
}

/** Créé depuis le site */
export async function POST(req: Request) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const body = await readJson(req);
  if (!isCategory(body.category)) return badRequest("Catégorie invalide");
  const title = str(body.title)?.slice(0, 120);
  if (!title) return badRequest("Le titre est obligatoire");
  const teamId = Number(body.team_id) || null;
  if (teamId && !getTeam(teamId, ws)) return badRequest("Équipe invalide");
  const eventId = Number(body.event_id) || null;
  const event = eventId ? getEvent(eventId, ws) : null;
  if (eventId && !event) return badRequest("Événement invalide");
  const ticket = createTicket(ws, {
    category: body.category,
    title,
    description: (str(body.description) ?? "").slice(0, 4000),
    priority: isPriority(body.priority) ? body.priority : CATEGORY_INFO[body.category].defaultPriority,
    team_id: teamId ?? event?.team_id ?? null,
    event_id: eventId,
    reporter: "Manager",
    reporter_discord_id: null,
    source: "site",
  });
  return Response.json(ticket, { status: 201 });
}
