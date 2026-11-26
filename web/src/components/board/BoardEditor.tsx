"use client";

import { Bomb, Circle, ClipboardCopy, Download, Eraser, MousePointer2, MoveUpRight, Pencil, Plus, Trash2, Type, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import BoardCanvas from "@/components/board/BoardCanvas";
import DraftEditor, { type DraftPlayer } from "@/components/board/DraftEditor";
import GameTheme from "@/components/GameTheme";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import {
  BOARD_GAMES,
  MAX_PAGES,
  UTILS,
  parsePool,
  type Board,
  type PoolEntry,
  type BoardContent,
  type BoardGame,
  type BoardItem,
  type BoardPage,
  type BoardTeam,
  type UtilKind,
} from "@/lib/boardModel";
import type { TeamWithPlayers } from "@/lib/queries";

type Tool = "move" | "unit" | "ability" | "player" | "util" | "pen" | "arrow" | "zone" | "text" | "spike" | "erase";

const DRAW_TOOLS: { id: Tool; label: string; icon: typeof Pencil; key: string }[] = [
  { id: "move", label: "Déplacer", icon: MousePointer2, key: "v" },
  { id: "pen", label: "Dessin", icon: Pencil, key: "d" },
  { id: "arrow", label: "Flèche", icon: MoveUpRight, key: "f" },
  { id: "zone", label: "Zone", icon: Circle, key: "z" },
  { id: "text", label: "Texte", icon: Type, key: "t" },
  { id: "spike", label: "Spike", icon: Bomb, key: "s" },
  { id: "erase", label: "Gomme", icon: Eraser, key: "e" },
];

const COLORS = ["#ffffff", "#facc15", "#4fb07a", "#e05a62", "#38bdf8", "#c084fc"];
const SLOT_KEY: Record<string, string> = { Grenade: "C", Ability1: "Q", Ability2: "E", Ultimate: "X" };
const UNIT_LABEL: Partial<Record<BoardGame, string>> = { valorant: "Agents", lol: "Champions" };

const uid = () => Math.random().toString(36).slice(2, 10);

/** Déplace un élément (un tracé bouge avec tous ses points) */
function moveItem(it: BoardItem, dx: number, dy: number): BoardItem {
  const c = (v: number) => Math.max(0, Math.min(1000, Math.round(v)));
  if (it.k === "path") return { ...it, x: c(it.x + dx), y: c(it.y + dy), points: it.points.map(([x, y]) => [c(x + dx), c(y + dy)]) };
  return { ...it, x: c(it.x + dx), y: c(it.y + dy) };
}

/** Les images (servies par le site) sont intégrées au SVG pour pouvoir le dessiner dans un canvas */
async function svgToPng(svg: SVGSVGElement): Promise<Blob> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll(".board-selection").forEach((n) => n.remove());
  const cache = new Map<string, string>();
  for (const img of clone.querySelectorAll("image")) {
    const href = img.getAttribute("href");
    if (!href) continue;
    if (!cache.has(href)) {
      const blob = await (await fetch(href)).blob();
      cache.set(
        href,
        await new Promise<string>((ok) => {
          const r = new FileReader();
          r.onload = () => ok(String(r.result));
          r.readAsDataURL(blob);
        }),
      );
    }
    img.setAttribute("href", cache.get(href)!);
  }
  clone.setAttribute("width", "1000");
  clone.setAttribute("height", "1000");
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1000;
    canvas.getContext("2d")!.drawImage(img, 0, 0);
    return await new Promise<Blob>((ok, ko) => canvas.toBlob((b) => (b ? ok(b) : ko(new Error("export impossible"))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function BoardEditor({ id }: { id: number }) {
  const toast = useToast();
  const router = useRouter();
  const svgRef = useRef<SVGSVGElement>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [content, setContent] = useState<BoardContent | null>(null);
  const [roster, setRoster] = useState<string[]>([]);
  // LoL : joueurs de l'équipe du tableau, avec leur pool de champions (null tant que pas chargé)
  const [lolRoster, setLolRoster] = useState<DraftPlayer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [tool, setTool] = useState<Tool>("move");
  const [team, setTeam] = useState<BoardTeam>("us");
  const [unitId, setUnitId] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [util, setUtil] = useState<UtilKind>("smoke");
  const [playerLabel, setPlayerLabel] = useState("1");
  const [color, setColor] = useState(COLORS[1]);
  const [label, setLabel] = useState("");
  const [filter, setFilter] = useState("");
  const [role, setRole] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<BoardItem | null>(null);
  const [undo, setUndo] = useState<BoardPage[][]>([]);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const drag = useRef<{ id: string; x: number; y: number; moved: boolean; before: BoardPage[] } | null>(null);
  const dirty = useRef(false);

  const game = board?.game;
  const teamId = board?.team_id;
  useEffect(() => {
    api<Board>(`/api/boards/${id}`)
      .then(setBoard)
      .catch((err) => setError((err as Error).message));
  }, [id]);
  useEffect(() => {
    if (!game) return;
    api<BoardContent>(`/api/boards/content?game=${game}`)
      .then(setContent)
      .catch((err) => toast(`Images indisponibles : ${(err as Error).message}`, "error"));
  }, [game, toast]);
  // CS2 : les pions peuvent porter le nom des joueurs de l'équipe
  useEffect(() => {
    if ((game !== "cs2" && game !== "lol") || !teamId) return;
    api<TeamWithPlayers[]>("/api/teams")
      .then((teams) => {
        const players = teams.find((t) => t.id === teamId)?.players ?? [];
        setRoster(players.map((p) => p.name));
        setLolRoster(
          [...players]
            .sort((a, b) => a.is_sub - b.is_sub || a.name.localeCompare(b.name))
            .map((p) => ({ id: p.id, name: p.name, sub: p.is_sub === 1, pool: parsePool(p.champion_pool) })),
        );
      })
      .catch(() => setLolRoster([]));
  }, [game, teamId]);

  const savePool = useCallback(
    (playerId: number, pool: PoolEntry[]) => {
      setLolRoster((r) => r?.map((p) => (p.id === playerId ? { ...p, pool } : p)) ?? r);
      api(`/api/players/${playerId}`, { method: "PATCH", json: { champion_pool: pool } }).catch(() => toast("Pool non enregistré, réessaie", "error"));
    },
    [toast],
  );

  // enregistrement automatique, 700 ms après la dernière modification
  useEffect(() => {
    if (!board || !dirty.current) return;
    const t = setTimeout(() => {
      dirty.current = false;
      setSaveState("saving");
      api(`/api/boards/${board.id}`, { method: "PATCH", json: { title: board.title, map: board.map, side: board.side, pages: board.pages, draft: board.draft ?? undefined } })
        .then(() => setSaveState("saved"))
        .catch(() => setSaveState("error"));
    }, 700);
    return () => clearTimeout(t);
  }, [board]);

  const page = board?.pages[Math.min(pageIndex, (board?.pages.length ?? 1) - 1)];
  const items = useMemo(() => page?.items ?? [], [page]);

  const update = useCallback((patch: Partial<Board>, keepHistory = true) => {
    setBoard((b) => {
      if (!b) return b;
      if (keepHistory && patch.pages) setUndo((u) => [...u.slice(-49), b.pages]);
      dirty.current = true;
      return { ...b, ...patch };
    });
  }, []);

  const setItems = useCallback(
    (next: BoardItem[], keepHistory = true) => {
      if (!board) return;
      update({ pages: board.pages.map((p, i) => (i === pageIndex ? { ...p, items: next } : p)) }, keepHistory);
    },
    [board, pageIndex, update],
  );

  const removeSelected = useCallback(() => {
    if (!selectedId) return;
    setItems(items.filter((i) => i.id !== selectedId));
    setSelectedId(null);
  }, [items, selectedId, setItems]);

  const undoLast = useCallback(() => {
    const prev = undo.at(-1);
    if (!prev) return;
    setUndo((u) => u.slice(0, -1));
    update({ pages: prev }, false);
    setPageIndex((i) => Math.min(i, prev.length - 1));
    setSelectedId(null);
  }, [undo, update]);

  const isMap = board?.kind === "map";
  // raccourcis : Suppr, Ctrl+Z et une lettre par outil
  useEffect(() => {
    if (!isMap) return;
    function onKey(e: KeyboardEvent) {
      const typing = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if (typing) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undoLast();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        removeSelected();
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const t = DRAW_TOOLS.find((x) => x.key === e.key.toLowerCase());
        if (t) setTool(t.id);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isMap, removeSelected, undoLast]);

  function point(e: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: Math.max(0, Math.min(1000, Math.round(p.x))), y: Math.max(0, Math.min(1000, Math.round(p.y))) };
  }

  function onDown(e: React.PointerEvent<SVGSVGElement>) {
    if (!board) return;
    const { x, y } = point(e);
    const hit = (e.target as Element).closest("[data-id]")?.getAttribute("data-id") ?? null;
    const base = { id: uid(), x, y };
    switch (tool) {
      case "move":
        setSelectedId(hit);
        if (hit) {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: hit, x, y, moved: false, before: board.pages };
        }
        return;
      case "erase":
        if (hit) setItems(items.filter((i) => i.id !== hit));
        return;
      case "unit":
        if (!unitId) return;
        setItems([...items, board.game === "lol" ? { ...base, k: "champion", champ: unitId, team } : { ...base, k: "agent", agent: unitId, team }]);
        return;
      case "ability":
        if (unitId && slot) setItems([...items, { ...base, k: "ability", agent: unitId, slot, team }]);
        return;
      case "player":
        if (playerLabel.trim()) setItems([...items, { ...base, k: "player", label: playerLabel.trim().slice(0, 3), team }]);
        return;
      case "util":
        setItems([...items, { ...base, k: "util", util, team }]);
        return;
      case "spike":
        setItems([...items.filter((i) => i.k !== "spike"), { ...base, k: "spike" }]);
        return;
      case "text":
        if (label.trim()) setItems([...items, { ...base, k: "text", text: label.trim().slice(0, 80), color }]);
        else toast("Écris d'abord le texte dans le champ sous l'outil", "info");
        return;
      case "pen":
      case "arrow":
        e.currentTarget.setPointerCapture(e.pointerId);
        setDraft({ ...base, k: "path", points: [[x, y], [x, y]], color, arrow: tool === "arrow" });
        return;
      case "zone":
        e.currentTarget.setPointerCapture(e.pointerId);
        setDraft({ ...base, k: "zone", r: 4, color });
        return;
    }
  }

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const { x, y } = point(e);
    const d = drag.current;
    if (d && board) {
      const dx = x - d.x;
      const dy = y - d.y;
      if (!dx && !dy) return;
      d.x = x;
      d.y = y;
      d.moved = true;
      setItems(
        items.map((i) => (i.id === d.id ? moveItem(i, dx, dy) : i)),
        false,
      );
      return;
    }
    if (!draft) return;
    if (draft.k === "zone") setDraft({ ...draft, r: Math.max(4, Math.min(400, Math.round(Math.hypot(x - draft.x, y - draft.y)))) });
    else if (draft.k === "path") {
      if (draft.arrow) setDraft({ ...draft, points: [draft.points[0], [x, y]] });
      else {
        const [lx, ly] = draft.points[draft.points.length - 1];
        if (Math.hypot(x - lx, y - ly) >= 6 && draft.points.length < 400) setDraft({ ...draft, points: [...draft.points, [x, y]] });
      }
    }
  }

  function onUp() {
    const d = drag.current;
    if (d) {
      drag.current = null;
      // un seul pas d'annulation pour tout le déplacement
      if (d.moved) setUndo((u) => [...u.slice(-49), d.before]);
      return;
    }
    if (!draft) return;
    const ok =
      (draft.k === "zone" && draft.r >= 10) ||
      (draft.k === "path" && draft.points.length >= 2 && Math.hypot(draft.points.at(-1)![0] - draft.points[0][0], draft.points.at(-1)![1] - draft.points[0][1]) >= 12);
    if (ok) setItems([...items, draft]);
    setDraft(null);
  }

  async function exportPng(mode: "download" | "copy") {
    if (!svgRef.current || !board || !page) return;
    setSelectedId(null);
    try {
      const blob = await svgToPng(svgRef.current);
      if (mode === "copy") {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        toast("Image copiée, colle-la dans Discord");
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${board.title} - ${page.name}.png`.replace(/[\\/:*?"<>|]/g, "-");
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
    } catch (err) {
      toast(`Export impossible : ${(err as Error).message}`, "error");
    }
  }

  async function removeBoard() {
    if (!board || !confirm(`Supprimer « ${board.title} » ?`)) return;
    await api(`/api/boards/${board.id}`, { method: "DELETE" });
    router.push("/strats");
  }

  function addPage() {
    if (!board || board.pages.length >= MAX_PAGES) return;
    // la nouvelle étape part de la précédente : on déplace les pions au lieu de tout replacer
    const copy = { name: `Étape ${board.pages.length + 1}`, items: items.map((i) => ({ ...i, id: uid() })) };
    update({ pages: [...board.pages.slice(0, pageIndex + 1), copy, ...board.pages.slice(pageIndex + 1)] });
    setPageIndex(pageIndex + 1);
  }

  function removePage() {
    if (!board || board.pages.length < 2 || !page) return;
    if (page.items.length && !confirm(`Supprimer l'étape « ${page.name} » ?`)) return;
    update({ pages: board.pages.filter((_, i) => i !== pageIndex) });
    setPageIndex(Math.max(0, pageIndex - 1));
  }

  if (error) return <Shell><p className="text-sm text-red-400">{error}</p></Shell>;
  if (!board || !page) return <Shell><p className="text-sm text-gray-500">Chargement…</p></Shell>;

  const conf = BOARD_GAMES[board.game];
  const header = (
    <div className="flex flex-wrap items-center gap-2">
      <Link href="/strats" className="text-sm text-gray-400 hover:text-white">
        Strats
      </Link>
      <span className="text-gray-600">/</span>
      <input
        className="input w-auto min-w-0 flex-1 py-1.5 font-semibold sm:max-w-sm"
        value={board.title}
        aria-label="Titre"
        maxLength={80}
        onChange={(e) => update({ title: e.target.value })}
      />
      {board.kind === "map" && (
        <>
          {conf.maps.length > 1 && (
            <select className="input w-auto py-1.5" value={board.map} aria-label="Map" onChange={(e) => update({ map: e.target.value })}>
              {conf.maps.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          )}
          <select className="input w-auto py-1.5" value={board.side} aria-label="Côté" onChange={(e) => update({ side: e.target.value as Board["side"] })}>
            <option value="ATK">{conf.sides.ATK}</option>
            <option value="DEF">{conf.sides.DEF}</option>
          </select>
        </>
      )}
      <span className={`ml-auto text-xs ${saveState === "error" ? "text-red-400" : "text-gray-500"}`}>
        {saveState === "saving" ? "Enregistrement…" : saveState === "error" ? "Non enregistré" : "Enregistré"}
      </span>
      <button type="button" className="btn-ghost py-1.5 text-red-300" onClick={removeBoard}>
        <Trash2 className="h-4 w-4" aria-hidden /> Supprimer
      </button>
    </div>
  );
  const eventLink = board.event_id && (
    <p className="text-xs text-gray-500">
      Lié à{" "}
      <Link href={`/matchs/${board.event_id}`} className="text-accent hover:underline">
        l&apos;événement
      </Link>
    </p>
  );

  if (board.kind === "draft" && board.draft) {
    return (
      <Shell game={board.game}>
        {header}
        {eventLink}
        <DraftEditor
          book={board.draft}
          champions={content?.units ?? null}
          roster={board.team_id ? lolRoster : []}
          onChange={(d) => update({ draft: d })}
          onPoolChange={savePool}
        />
      </Shell>
    );
  }

  const mapIcon = content?.maps.find((m) => m.name === board.map)?.icon ?? null;
  const units = (content?.units ?? []).filter(
    (u) => (!filter || u.name.toLowerCase().includes(filter.toLowerCase())) && (!role || u.role === role),
  );
  const roles = [...new Set((content?.units ?? []).map((u) => u.role).filter(Boolean))].sort();
  const current = content?.units.find((u) => u.id === unitId);
  const tools = DRAW_TOOLS.filter((t) => t.id !== "spike" || board.game !== "lol");
  const utils = (Object.keys(UTILS) as UtilKind[]).filter((u) => UTILS[u].game === board.game);
  const cursor = tool === "move" ? "default" : tool === "erase" ? "not-allowed" : "crosshair";
  const pressed = (on: boolean) => (on ? "border-accent/60 bg-accent/10 text-white" : "border-line text-gray-400 hover:text-white");

  return (
    <Shell game={board.game}>
      {header}
      {eventLink}

      {/* étapes */}
      <div className="flex flex-wrap items-center gap-1.5">
        {board.pages.map((p, i) => (
          <button
            key={i}
            type="button"
            onClick={() => {
              setPageIndex(i);
              setSelectedId(null);
            }}
            className={`rounded-md border px-2.5 py-1 text-sm ${pressed(i === pageIndex)}`}
          >
            {p.name}
          </button>
        ))}
        <button type="button" className="btn-ghost px-2 py-1" onClick={addPage} disabled={board.pages.length >= MAX_PAGES} title="Nouvelle étape (copie de celle-ci)">
          <Plus className="h-4 w-4" aria-hidden /> Étape
        </button>
        <input
          className="input ml-auto w-40 py-1"
          value={page.name}
          aria-label="Nom de l'étape"
          maxLength={40}
          onChange={(e) => update({ pages: board.pages.map((p, i) => (i === pageIndex ? { ...p, name: e.target.value } : p)) }, false)}
        />
        {board.pages.length > 1 && (
          <button type="button" className="text-gray-500 hover:text-red-400" onClick={removePage} aria-label="Supprimer l'étape">
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[auto_minmax(0,1fr)_17rem]">
        {/* outils */}
        <div className="flex flex-wrap gap-1.5 lg:w-36 lg:flex-col">
          {tools.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTool(t.id)}
              aria-pressed={tool === t.id}
              title={`${t.label} (${t.key.toUpperCase()})`}
              className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm ${pressed(tool === t.id)}`}
            >
              <t.icon className="h-4 w-4" aria-hidden /> {t.id === "spike" && board.game === "cs2" ? "Bombe" : t.label}
            </button>
          ))}
          {tool === "text" && (
            <input className="input py-1.5" placeholder="Texte à poser" value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} autoFocus />
          )}
          <div className="flex flex-wrap gap-1.5 py-1" role="radiogroup" aria-label="Couleur">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                className={`h-6 w-6 rounded ${color === c ? "ring-2 ring-white ring-offset-2 ring-offset-background" : ""}`}
                style={{ background: c }}
              />
            ))}
          </div>
          <button type="button" className="btn-ghost justify-start py-1.5" onClick={undoLast} disabled={!undo.length} title="Annuler (Ctrl+Z)">
            <Undo2 className="h-4 w-4" aria-hidden /> Annuler
          </button>
          <button type="button" className="btn-ghost justify-start py-1.5" onClick={() => items.length && confirm("Vider cette étape ?") && setItems([])}>
            <Trash2 className="h-4 w-4" aria-hidden /> Vider l&apos;étape
          </button>
          <button type="button" className="btn-ghost justify-start py-1.5" onClick={() => exportPng("copy")}>
            <ClipboardCopy className="h-4 w-4" aria-hidden /> Copier l&apos;image
          </button>
          <button type="button" className="btn-ghost justify-start py-1.5" onClick={() => exportPng("download")}>
            <Download className="h-4 w-4" aria-hidden /> PNG
          </button>
        </div>

        {/* carte */}
        <div className="mx-auto w-full max-w-[min(100%,78vh)]">
          <BoardCanvas
            ref={svgRef}
            game={board.game}
            mapIcon={mapIcon}
            items={items}
            draft={draft}
            selectedId={selectedId}
            content={content}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            cursor={cursor}
            className="aspect-square w-full rounded-lg border border-line"
          />
          {selectedId && (
            <p className="mt-2 flex items-center gap-2 text-xs text-gray-500">
              Élément sélectionné.
              <button type="button" className="text-red-300 hover:underline" onClick={removeSelected}>
                Supprimer
              </button>
              <span>(ou touche Suppr)</span>
            </p>
          )}
        </div>

        {/* pions du jeu */}
        <div className="space-y-3">
          <div className="flex rounded-md border border-line p-0.5 text-sm" role="radiogroup" aria-label="Équipe">
            {(["us", "them"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={team === t}
                onClick={() => setTeam(t)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded px-2 py-1 ${team === t ? "bg-raised text-white" : "text-gray-400"}`}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: conf.colors[t] }} />
                {conf.teams[t]}
              </button>
            ))}
          </div>

          {board.game === "cs2" && (
            <div>
              <span className="label">Joueurs</span>
              <div className="flex flex-wrap gap-1">
                {[...["1", "2", "3", "4", "5"], ...roster].map((name) => {
                  const short = name.slice(0, 3);
                  const on = tool === "player" && playerLabel === short;
                  return (
                    <button
                      key={name}
                      type="button"
                      title={name}
                      aria-pressed={on}
                      onClick={() => {
                        setPlayerLabel(short);
                        setTool("player");
                      }}
                      className={`rounded-md border px-2 py-1 text-sm ${pressed(on)}`}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {utils.length > 0 && (
            <div>
              <span className="label">{board.game === "cs2" ? "Grenades" : "Vision"}</span>
              <div className="flex flex-wrap gap-1">
                {utils.map((u) => (
                  <button
                    key={u}
                    type="button"
                    aria-pressed={tool === "util" && util === u}
                    onClick={() => {
                      setUtil(u);
                      setTool("util");
                    }}
                    className={`rounded-md border px-2 py-1 text-sm ${pressed(tool === "util" && util === u)}`}
                  >
                    {UTILS[u].label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {current && current.abilities.length > 0 && (
            <div>
              <span className="label">Compétences de {current.name}</span>
              <div className="flex gap-1.5">
                {current.abilities.map((ab) => (
                  <button
                    key={ab.slot}
                    type="button"
                    title={ab.name}
                    aria-pressed={tool === "ability" && slot === ab.slot}
                    onClick={() => {
                      setSlot(ab.slot);
                      setTool("ability");
                    }}
                    className={`flex flex-1 flex-col items-center gap-0.5 rounded-md border p-1.5 text-[10px] ${pressed(tool === "ability" && slot === ab.slot)}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ab.icon} alt="" className="h-6 w-6" />
                    <span className="text-gray-400">{SLOT_KEY[ab.slot]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {UNIT_LABEL[board.game] && (
            <div>
              <span className="label">{UNIT_LABEL[board.game]}</span>
              <div className="mb-2 flex gap-1.5">
                <input className="input py-1.5" placeholder="Filtrer" value={filter} onChange={(e) => setFilter(e.target.value)} />
                <select className="input w-auto py-1.5" aria-label="Rôle" value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="">Tous</option>
                  {roles.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </div>
              {!content && <p className="text-xs text-gray-500">Chargement…</p>}
              <div className="grid max-h-[50vh] grid-cols-5 gap-1 overflow-y-auto pr-1 lg:grid-cols-4">
                {units.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    title={`${u.name} (${u.role})`}
                    aria-pressed={unitId === u.id && tool === "unit"}
                    onClick={() => {
                      setUnitId(u.id);
                      setTool("unit");
                    }}
                    className={`overflow-hidden rounded-md border ${unitId === u.id ? "border-accent" : "border-line hover:border-line-strong"}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u.icon} alt={u.name} loading="lazy" className="aspect-square w-full bg-raised" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}

function Shell({ game, children }: { game?: BoardGame; children: React.ReactNode }) {
  return (
    <>
      <GameTheme game={game} />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-3 p-4 sm:p-6">{children}</main>
    </>
  );
}
