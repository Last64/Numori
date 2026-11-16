"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import GameTheme from "@/components/GameTheme";
import { api } from "@/lib/api";
import { BOARD_GAMES, type Board, type BoardGame, type BoardSummary } from "@/lib/boardModel";
import { gameOfTeam } from "@/lib/games";
import type { TeamWithPlayers } from "@/lib/queries";

const GAMES = Object.keys(BOARD_GAMES) as BoardGame[];

/** Liste des tableaux de strat (Valorant, LoL, CS2) et des drafts LoL, et création */
export default function BoardsPage({ initialBoards = null, initialTeams = null }: { initialBoards?: BoardSummary[] | null; initialTeams?: TeamWithPlayers[] | null }) {
  const router = useRouter();
  const [boards, setBoards] = useState<BoardSummary[] | null>(initialBoards);
  const [teams, setTeams] = useState<TeamWithPlayers[]>(initialTeams ?? []);
  const [game, setGame] = useState<BoardGame>("valorant");
  const [form, setForm] = useState({ kind: "map", title: "", map: BOARD_GAMES.valorant.maps[0], side: "ATK", team_id: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // les tableaux et les équipes arrivent avec la page ; sinon (page ouverte sans eux) on les demande
  useEffect(() => {
    if (initialBoards && initialTeams) return;
    api<BoardSummary[]>("/api/boards")
      .then(setBoards)
      .catch((err) => setError((err as Error).message));
    api<TeamWithPlayers[]>("/api/teams")
      .then(setTeams)
      .catch(() => {});
  }, [initialBoards, initialTeams]);

  function changeGame(g: BoardGame) {
    setGame(g);
    setForm({ ...form, kind: "map", map: BOARD_GAMES[g].maps[0], team_id: "" });
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const board = await api<Board>("/api/boards", {
        method: "POST",
        json: { ...form, game, team_id: form.team_id ? Number(form.team_id) : null },
      });
      router.push(`/strats/${board.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const conf = BOARD_GAMES[game];
  const gameTeams = teams.filter((t) => gameOfTeam(t.game).id === game);
  const shown = (boards ?? []).filter((b) => b.game === game);

  return (
    <>
      <GameTheme game={game} />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 p-4 sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-semibold">Strats</h1>
          <p className="text-sm text-gray-400">Tableaux tactiques sur la minimap, étape par étape. Pour LoL, aussi des drafts.</p>
        </div>

        <div className="flex gap-1.5" role="tablist" aria-label="Jeu">
          {GAMES.map((g) => (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={game === g}
              onClick={() => changeGame(g)}
              className={`rounded-md border px-3 py-1.5 text-sm ${game === g ? "border-accent/60 bg-accent/10 text-white" : "border-line text-gray-400 hover:text-white"}`}
            >
              {BOARD_GAMES[g].name}
            </button>
          ))}
        </div>

        <form onSubmit={create} className="card flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-48 flex-1">
            <label className="label" htmlFor="board-title">
              Nouveau
            </label>
            <input
              id="board-title"
              className="input"
              placeholder={form.kind === "draft" ? "Ex. Draft finale" : "Ex. Exec A rapide"}
              value={form.title}
              maxLength={80}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          {game === "lol" && (
            <select className="input w-auto" aria-label="Type" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="map">Carte</option>
              <option value="draft">Draft</option>
            </select>
          )}
          {form.kind === "map" && conf.maps.length > 1 && (
            <select className="input w-auto" aria-label="Map" value={form.map} onChange={(e) => setForm({ ...form, map: e.target.value })}>
              {conf.maps.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          )}
          <select className="input w-auto" aria-label="Côté" value={form.side} onChange={(e) => setForm({ ...form, side: e.target.value })}>
            <option value="ATK">{conf.sides.ATK}</option>
            <option value="DEF">{conf.sides.DEF}</option>
          </select>
          <select className="input w-auto" aria-label="Équipe" value={form.team_id} onChange={(e) => setForm({ ...form, team_id: e.target.value })}>
            <option value="">Sans équipe</option>
            {gameTeams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <button className="btn-primary" disabled={busy}>
            Créer
          </button>
        </form>
        {error && <p className="text-sm text-red-400">{error}</p>}

        <section>
          {!boards && !error && <p className="text-sm text-gray-500">Chargement…</p>}
          {boards && shown.length === 0 && <p className="text-sm text-gray-500">Rien pour {conf.name} pour l&apos;instant.</p>}
          <ul className="divide-y divide-line border-y border-line">
            {shown.map((b) => (
              <li key={b.id}>
                <a href={`/strats/${b.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm hover:text-white">
                  <span className="min-w-0 flex-1 truncate font-medium">{b.title}</span>
                  <span className="text-gray-400">
                    {b.kind === "draft" ? "Draft" : `${b.map} · ${conf.sides[b.side]}`}
                  </span>
                  {b.kind === "map" && (
                    <span className="text-gray-500">
                      {b.page_count} étape{b.page_count > 1 ? "s" : ""}
                    </span>
                  )}
                  {b.team_name && <span className="text-gray-500">{b.team_name}</span>}
                  {b.event_title && <span className="text-gray-500">{b.event_title}</span>}
                  <span className="text-xs text-gray-600">{new Date(b.updated_at).toLocaleDateString("fr-FR")}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
