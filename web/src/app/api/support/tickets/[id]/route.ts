import { badRequest, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { isPriority, isTicketStatus } from "@/lib/support";
import { addMessage, getTicket, updateTicket } from "@/lib/tickets";
import { readJson, str } from "@/lib/validate";

export async function GET(_req: Request, ctx: RouteContext<"/api/support/tickets/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const ticket = getTicket(Number((await ctx.params).id), ws);
  return ticket ? Response.json(ticket) : notFound("Ticket introuvable");
}

/** Body : { status?, priority?, title?, description?, comment? } */
export async function PATCH(req: Request, ctx: RouteContext<"/api/support/tickets/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const id = Number((await ctx.params).id);
  if (!getTicket(id, ws)) return notFound("Ticket introuvable");
  const body = await readJson(req);
  if ("status" in body && !isTicketStatus(body.status)) return badRequest("Statut invalide");
  if ("priority" in body && !isPriority(body.priority)) return badRequest("Urgence invalide");
  const patch = {
    ...(isTicketStatus(body.status) ? { status: body.status } : {}),
    ...(isPriority(body.priority) ? { priority: body.priority } : {}),
    ...(str(body.title) ? { title: str(body.title)!.slice(0, 120) } : {}),
    ...("description" in body ? { description: (str(body.description) ?? "").slice(0, 4000) } : {}),
  };
  updateTicket(id, ws, patch, "Manager");
  const comment = str(body.comment);
  if (comment) addMessage(id, "Manager", comment.slice(0, 4000));
  return Response.json(getTicket(id, ws));
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/support/tickets/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  db().prepare("DELETE FROM support_tickets WHERE id = ? AND workspace_id = ?").run(Number((await ctx.params).id), ws);
  return Response.json({ ok: true });
}
