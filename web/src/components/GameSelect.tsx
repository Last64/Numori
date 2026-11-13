"use client";

import { Check, ChevronDown, Layers } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { GAMES, getGame, type GameConfig } from "@/lib/games";

/** Badge du jeu : surface neutre, petit repère à la couleur sobre du jeu, sigle en capitales compactes */
export function GameBadge({ game, className = "" }: { game: GameConfig; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded border border-line bg-raised px-1.5 py-px text-[10px] font-semibold uppercase tracking-[0.04em] text-muted ${className}`}>
      <span className="h-2 w-2 rounded-[2px]" style={{ background: game.color }} aria-hidden />
      {game.short}
    </span>
  );
}

/**
 * Liste déroulante des jeux. `allLabel` ajoute une option « tous les jeux » (valeur "all").
 * `counts` affiche le nombre d'équipes par jeu ; un jeu sans équipe reste choisissable.
 */
export default function GameSelect({
  value,
  onChange,
  allLabel,
  counts,
  label = "Jeu",
}: {
  value: string;
  onChange: (id: string) => void;
  allLabel?: string;
  counts?: Record<string, number>;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const listId = useId();
  const options = [...(allLabel ? [{ id: "all", name: allLabel }] : []), ...GAMES.map((g) => ({ id: g.id, name: g.name }))];
  const current = options.find((o) => o.id === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  function choose(id: string) {
    onChange(id);
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") return setOpen(false);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setActive(Math.max(0, options.findIndex((o) => o.id === value)));
        return setOpen(true);
      }
      setActive((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
    } else if ((e.key === "Enter" || e.key === " ") && open) {
      e.preventDefault();
      choose(options[active].id);
    }
  }

  const swatch = (id: string) =>
    id === "all" ? (
      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-line text-gray-300"><Layers className="h-3 w-3" aria-hidden /></span>
    ) : (
      <span
        className="flex h-5 w-5 items-center justify-center rounded-md font-display text-[8px] font-semibold"
        style={{ background: `color-mix(in oklab, ${getGame(id).color} 20%, var(--surface))`, color: getGame(id).color }}
      >
        {getGame(id).short}
      </span>
    );

  return (
    <div ref={ref} className="relative" onKeyDown={onKeyDown}>
      <button
        type="button"
        onClick={() => {
          setActive(Math.max(0, options.findIndex((o) => o.id === value)));
          setOpen(!open);
        }}
        className="flex w-full min-w-48 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-2 text-left text-sm transition hover:border-line-strong"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`${label} : ${current.name}`}
      >
        {swatch(current.id)}
        <span className="flex-1 truncate font-medium">{current.name}</span>
        <ChevronDown className={`h-4 w-4 text-gray-500 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          className="animate-pop absolute left-0 z-30 mt-1.5 w-full min-w-56 overflow-hidden rounded-lg border border-line-strong bg-raised p-1"
        >
          {options.map((o, i) => (
            <li
              key={o.id}
              role="option"
              aria-selected={o.id === value}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(o.id)}
              className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-sm ${i === active ? "bg-raised" : ""}`}
            >
              {swatch(o.id)}
              <span className="flex-1">{o.name}</span>
              {counts && o.id !== "all" && <span className="text-xs text-gray-500">{counts[o.id] ?? 0} éq.</span>}
              {o.id === value && <Check className="h-4 w-4 text-accent" aria-hidden />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
