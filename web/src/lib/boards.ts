import { db } from "./db";
import { isBoardGame, sanitizeDraft, sanitizePages, type Board, type BoardSummary } from "./boardModel";

export * from "./boardModel";

type Row = Omit<Board, "pages" | "draft"> & { pages: string; draft: string | null };

const json = (s: string | null) => {
  try {
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
};

function parse(row: Row): Board {
  return {
    ...row,
    game: isBoardGame(row.game) ? row.game : "valorant",
    kind: row.kind === "draft" ? "draft" : "map",
    side: row.side === "DEF" ? "DEF" : "ATK",
    pages: sanitizePages(json(row.pages)),
    draft: row.kind === "draft" ? sanitizeDraft(json(row.draft)) : null,
  };
}

/** Un tableau de l'espace `ws` (ceux des autres espaces n'existent pas pour lui) */
export function getBoard(id: number, ws: number): Board | null {
  const row = db().prepare("SELECT * FROM boards WHERE id = ? AND workspace_id = ?").get(id, ws) as unknown as Row | undefined;
  return row ? parse(row) : null;
}

export function listBoards(ws: number, filter: { eventId?: number; teamId?: number; game?: string } = {}): BoardSummary[] {
  const where: string[] = ["b.workspace_id = ?"];
  const params: (number | string)[] = [ws];
  if (filter.eventId) {
    where.push("b.event_id = ?");
    params.push(filter.eventId);
  }
  if (filter.teamId) {
    where.push("b.team_id = ?");
    params.push(filter.teamId);
  }
  if (filter.game) {
    where.push("b.game = ?");
    params.push(filter.game);
  }
  const rows = db()
    .prepare(
      `SELECT b.id, b.game, b.kind, b.title, b.map, b.side, b.team_id, b.event_id, b.created_at, b.updated_at,
              json_array_length(b.pages) AS page_count, t.name AS team_name, e.title AS event_title
       FROM boards b LEFT JOIN teams t ON t.id = b.team_id LEFT JOIN events e ON e.id = b.event_id
       WHERE ${where.join(" AND ")} ORDER BY b.updated_at DESC LIMIT 200`,
    )
    .all(...params) as unknown as BoardSummary[];
  return rows.map((r) => ({
    ...r,
    game: isBoardGame(r.game) ? r.game : "valorant",
    kind: r.kind === "draft" ? "draft" : "map",
    side: r.side === "DEF" ? "DEF" : "ATK",
  }));
}
