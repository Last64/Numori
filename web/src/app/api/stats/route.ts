import type { NextRequest } from "next/server";
import { managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { teamStats } from "@/lib/stats";

/** ?teamId=1&days=90 */
export async function GET(req: NextRequest) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const sp = req.nextUrl.searchParams;
  const days = [30, 90, 180, 365].includes(Number(sp.get("days"))) ? Number(sp.get("days")) : 90;
  const stats = teamStats(Number(sp.get("teamId")), ws, days);
  return stats ? Response.json(stats) : notFound("Équipe introuvable");
}
