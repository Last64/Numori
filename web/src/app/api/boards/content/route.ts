import type { NextRequest } from "next/server";
import { badRequest, managerWorkspace, unauthorized } from "@/lib/auth";
import { boardContent } from "@/lib/boardContent";
import { isBoardGame } from "@/lib/boardModel";

/** Minimaps et unités (agents, champions) d'un jeu, pour l'éditeur de tableaux */
export async function GET(req: NextRequest) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const game = req.nextUrl.searchParams.get("game");
  if (!isBoardGame(game)) return badRequest("Jeu inconnu");
  try {
    return Response.json(await boardContent(game));
  } catch (err) {
    return Response.json({ error: `Images indisponibles : ${(err as Error).message}` }, { status: 502 });
  }
}
