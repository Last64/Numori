import type { NextRequest } from "next/server";
import { badRequest, managerWorkspace, unauthorized } from "@/lib/auth";
import { BOARD_GAMES, LOL_MAP, emptyDraftBook, getBoard, isBoardGame, listBoards, sanitizeDraft, sanitizePages } from "@/lib/boards";
import { db } from "@/lib/db";
import { gameOfTeam } from "@/lib/games";
import { getEvent, getTeam } from "@/lib/queries";
import { readJson, str } from "@/lib/validate";

export async function GET(req: NextRequest) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const sp = req.nextUrl.searchParams;
  // les tableaux de l'équipe et ceux sans équipe du même jeu
  const forTeam = getTeam(Number(sp.get("forTeam")) || 0, ws);
  if (forTeam) {
    const game = gameOfTeam(forTeam.game).id;
    return Response.json(listBoards(ws, { game }).filter((b) => b.team_id === forTeam.id || b.team_id === null));
  }
  return Response.json(
    listBoards(ws, {
      eventId: Number(sp.get("eventId")) || undefined,
      teamId: Number(sp.get("teamId")) || undefined,
      game: sp.get("game") ?? undefined,
    }),
  );
}

export async function POST(req: Request) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const body = await readJson(req);
  const event = body.event_id ? getEvent(Number(body.event_id), ws) : null;
  if (body.event_id && !event) return badRequest("Événement introuvable");
  const team = getTeam(event?.team_id ?? Number(body.team_id ?? 0), ws);
  if (body.team_id && !team) return badRequest("Équipe introuvable");

  // le jeu vient de l'événement ou de l'équipe s'il y en a une
  const game = event?.game ?? body.game;
  if (!isBoardGame(game)) return badRequest("Les tableaux existent pour Valorant, LoL et CS2");
  const kind = body.kind === "draft" ? "draft" : "map";
  if (kind === "draft" && game !== "lol") return badRequest("La draft n'existe que pour LoL");
  const conf = BOARD_GAMES[game];
  const map = kind === "draft" ? LOL_MAP : conf.maps.find((m) => m === body.map) ?? (body.map ? null : conf.maps[0]);
  if (!map) return badRequest("Map inconnue");
  const side = body.side === "DEF" ? "DEF" : "ATK";

  const draft =
    kind === "draft"
      ? body.draft
        ? sanitizeDraft(body.draft)
        : // notre équipe du côté choisi, l'adversaire en face
          side === "ATK"
          ? emptyDraftBook(team?.name ?? "Bleu", event?.opponent ?? "Rouge", team ? "blue" : null)
          : emptyDraftBook(event?.opponent ?? "Bleu", team?.name ?? "Rouge", team ? "red" : null)
      : null;
  const title =
    str(body.title) ?? (kind === "draft" ? `Draft${event?.opponent ? ` vs ${event.opponent}` : ""}` : `${map} ${conf.sides[side]}`);

  const res = db()
    .prepare("INSERT INTO boards (workspace_id, game, kind, title, map, side, team_id, event_id, pages, draft) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(ws, game, kind, title.slice(0, 80), map, side, team?.id ?? null, event?.id ?? null, JSON.stringify(sanitizePages(body.pages)), draft && JSON.stringify(draft));
  return Response.json(getBoard(Number(res.lastInsertRowid), ws), { status: 201 });
}
