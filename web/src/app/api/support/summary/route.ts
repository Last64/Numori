import { managerWorkspace, unauthorized } from "@/lib/auth";
import { ticketCounts } from "@/lib/tickets";

/** Compteurs du badge Support : tickets actifs et urgents (Haute ou Critique) */
export async function GET() {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return Response.json(ticketCounts(ws));
}
