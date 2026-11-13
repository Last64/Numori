import type { NextRequest } from "next/server";
import { managerWorkspace, unauthorized } from "@/lib/auth";
import { EVENT_TYPES, type EventType } from "@/lib/constants";
import { search } from "@/lib/queries";

export async function GET(req: NextRequest) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").slice(0, 200);
  const types = (sp.get("types") ?? "").split(",").filter((t): t is EventType => (EVENT_TYPES as readonly string[]).includes(t));
  const teamId = Number(sp.get("teamId")) || undefined;
  const p = sp.get("period");
  const period = p === "upcoming" || p === "past" ? p : "all";
  // sans mot ni filtre il n'y a rien à chercher
  if (!q.trim() && !types.length && !teamId && period === "all") {
    return Response.json({ events: [], eventCount: 0, teams: [], players: [] });
  }
  return Response.json(search(ws, q, { types, teamId, period }));
}
