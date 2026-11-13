"use client";

import { useRef, useState } from "react";
import { DAYS, SLOT_COUNT, SLOT_INFO, SLOT_STATUSES, slotKey, slotLabel, type SlotStatus } from "@/lib/heatmap";

export type Brush = SlotStatus | "ERASE";
export type CellChange = { day: number; slot: number; status: SlotStatus | null };

/**
 * Grille 7 jours × 12 créneaux (18:00 → minuit). Clic ou glisser pour peindre avec le pinceau choisi,
 * à la souris comme au doigt. `onPaint` reçoit les cases modifiées à la fin du geste.
 */
export default function SlotGrid({
  value,
  onPaint,
  disabled,
  todayIndex,
}: {
  value: Map<string, SlotStatus>;
  onPaint: (changes: CellChange[]) => void;
  disabled?: boolean;
  /** colonne du jour à mettre en avant (semaine en cours) */
  todayIndex?: number;
}) {
  const [brush, setBrush] = useState<Brush>("YES");
  const [draft, setDraft] = useState<Map<string, SlotStatus | null> | null>(null);
  const painting = useRef<Map<string, SlotStatus | null> | null>(null);

  const shown = (k: string) => (draft?.has(k) ? draft.get(k) : value.get(k));

  function paint(day: number, slot: number) {
    const map = painting.current;
    if (!map) return;
    const k = slotKey(day, slot);
    if (map.has(k)) return;
    map.set(k, brush === "ERASE" ? null : brush);
    setDraft(new Map(map));
  }

  function cellAt(x: number, y: number) {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-cell]");
    return el ? { day: Number(el.dataset.day), slot: Number(el.dataset.slot) } : null;
  }

  function end() {
    const map = painting.current;
    painting.current = null;
    setDraft(null);
    if (!map?.size) return;
    // on n'envoie que les cases qui changent vraiment
    const changes = [...map]
      .map(([k, status]) => {
        const [day, slot] = k.split(":").map(Number);
        return { day, slot, status };
      })
      .filter((c) => (value.get(slotKey(c.day, c.slot)) ?? null) !== c.status);
    if (changes.length) onPaint(changes);
  }

  // clavier : Entrée ou Espace sur une case applique le pinceau
  function onKey(e: React.KeyboardEvent, day: number, slot: number) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    const status = brush === "ERASE" ? null : brush;
    if ((value.get(slotKey(day, slot)) ?? null) !== status) onPaint([{ day, slot, status }]);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Pinceau">
        {[...SLOT_STATUSES, "ERASE" as const].map((b) => {
          const info = b === "ERASE" ? { label: "Effacer", color: "#64748b" } : SLOT_INFO[b];
          return (
            <button
              key={b}
              type="button"
              role="radio"
              aria-checked={brush === b}
              onClick={() => setBrush(b)}
              className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition"
              style={brush === b ? { borderColor: info.color, background: `color-mix(in oklab, ${info.color} 15%, var(--surface))`, color: "white" } : { borderColor: "var(--line)", color: "#9ca3af" }}
            >
              <span className="h-3 w-3 rounded-sm" style={{ background: b === "ERASE" ? "transparent" : info.color, border: b === "ERASE" ? "1px dashed #64748b" : undefined }} />
              {info.label}
            </button>
          );
        })}
        <span className="ml-auto hidden text-xs text-gray-500 sm:inline">Clique ou glisse sur la grille</span>
      </div>

      <div
        className={`grid select-none grid-cols-[2.75rem_repeat(7,minmax(0,1fr))] gap-0.5 sm:gap-1 ${disabled ? "pointer-events-none opacity-60" : ""}`}
        style={{ touchAction: "none" }}
        onPointerDown={(e) => {
          const c = cellAt(e.clientX, e.clientY);
          if (!c) return;
          painting.current = new Map();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          paint(c.day, c.slot);
        }}
        onPointerMove={(e) => {
          if (!painting.current) return;
          const c = cellAt(e.clientX, e.clientY);
          if (c) paint(c.day, c.slot);
        }}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div />
        {DAYS.map((d, i) => (
          <div key={d} className={`pb-1 text-center text-[11px] font-semibold uppercase ${i === todayIndex ? "text-accent" : "text-gray-400"}`}>
            {d}
          </div>
        ))}
        {Array.from({ length: SLOT_COUNT }, (_, slot) => (
          <Row key={slot} slot={slot}>
            {DAYS.map((_, day) => {
              const s = shown(slotKey(day, slot));
              const info = s ? SLOT_INFO[s] : null;
              return (
                <div
                  key={day}
                  data-cell
                  data-day={day}
                  data-slot={slot}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => onKey(e, day, slot)}
                  aria-label={`${DAYS[day]} ${slotLabel(slot)} : ${info?.label ?? "non renseigné"}`}
                  className={`h-7 cursor-pointer rounded-[4px] border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:h-8 ${slot % 2 === 0 ? "mt-0.5" : ""}`}
                  style={
                    info
                      ? { background: `color-mix(in oklab, ${info.color} 33%, var(--surface))`, borderColor: `color-mix(in oklab, ${info.color} 60%, var(--surface))` }
                      : { background: "var(--sunken)", borderColor: day === todayIndex ? "var(--accent)" : "var(--line)" }
                  }
                />
              );
            })}
          </Row>
        ))}
      </div>
    </div>
  );
}

function Row({ slot, children }: { slot: number; children: React.ReactNode }) {
  return (
    <>
      <div className={`flex items-center text-[10px] tabular-nums text-gray-500 ${slot % 2 === 0 ? "mt-0.5" : ""}`}>{slot % 2 === 0 ? slotLabel(slot) : ""}</div>
      {children}
    </>
  );
}
