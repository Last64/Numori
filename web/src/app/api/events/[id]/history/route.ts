import { managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { getEvent, headToHead } from "@/lib/queries";

/** Bilan contre l'adversaire de cet événement */
export async function GET(_req: Request, ctx: RouteContext<"/api/events/[id]/history">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const event = getEvent(Number((await ctx.params).id), ws);
  if (!event) return notFound("Événement introuvable");
  return Response.json(headToHead(event));
}
