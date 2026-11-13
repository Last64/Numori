import type { NextRequest } from "next/server";
import { managerWorkspace, unauthorized } from "@/lib/auth";
import { serviceStatus } from "@/lib/status";

/** État des services ; ?refresh=1 ignore le cache d'une minute */
export async function GET(req: NextRequest) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return Response.json(await serviceStatus(ws, req.nextUrl.searchParams.get("refresh") === "1"));
}
