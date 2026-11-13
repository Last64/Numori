"use client";

import { Crosshair, ListOrdered, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { BOARD_GAMES, isBoardGame, type Board, type BoardKind, type BoardSummary } from "@/lib/boardModel";

/** Tableaux de strat (et drafts LoL) d'un événement ; `editable` ajoute les boutons de création */
export default function LinkedBoards({
  eventId,
  game,
  plannedMaps = [],
  editable,
}: {
  eventId: number;
  game: string;
  plannedMaps?: string[];
  editable?: boolean;
}) {
  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<BoardSummary[]>(`/api/boards?eventId=${eventId}`)
      .then(setBoards)
      .catch(() => {});
  }, [eventId]);

  if (!isBoardGame(game)) return null;
  const conf = BOARD_GAMES[game];

  async function create(kind: BoardKind) {
    setBusy(true);
    setError(null);
    const map = plannedMaps.find((m) => conf.maps.includes(m)) ?? conf.maps[0];
    try {
      const b = await api<Board>("/api/boards", { method: "POST", json: { event_id: eventId, kind, map, side: "ATK" } });
      setBoards((list) => [{ ...b, page_count: b.pages.length, team_name: null, event_title: null }, ...list]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!editable && !boards.length) return null;
  return (
    <div className="space-y-1.5">
      {boards.map((b) => (
        <a
          key={b.id}
          href={`/strats/${b.id}`}
          target={editable ? "_blank" : undefined}
          rel="noreferrer"
          className="flex items-center gap-2 rounded-lg bg-raised px-3 py-2 text-sm hover:text-white"
        >
          {b.kind === "draft" ? (
            <ListOrdered className="h-4 w-4 shrink-0 text-accent" aria-hidden />
          ) : (
            <Crosshair className="h-4 w-4 shrink-0 text-accent" aria-hidden />
          )}
          <span className="min-w-0 flex-1 truncate font-medium">{b.title}</span>
          <span className="text-xs text-gray-500">
            {b.kind === "draft" ? "Draft" : `${b.map} · ${conf.sides[b.side]} · ${b.page_count} étape${b.page_count > 1 ? "s" : ""}`}
          </span>
        </a>
      ))}
      {editable && (
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className="btn-ghost py-1.5" onClick={() => create("map")} disabled={busy}>
            <Plus className="h-4 w-4" aria-hidden /> Nouveau tableau
          </button>
          {game === "lol" && (
            <button type="button" className="btn-ghost py-1.5" onClick={() => create("draft")} disabled={busy}>
              <Plus className="h-4 w-4" aria-hidden /> Nouvelle draft
            </button>
          )}
        </div>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
