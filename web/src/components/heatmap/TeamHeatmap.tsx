"use client";

import { useState } from "react";
import { consolidate, DAYS, playableWindows, SLOT_COUNT, slotKey, slotLabel, type Slot } from "@/lib/heatmap";
import type { EventType } from "@/lib/constants";
import type { Player } from "@/lib/db";
import SlotSuggestions, { type WeekEvent } from "./SlotSuggestions";

/**
 * Vue staff : chaque case montre combien de joueurs sont dispos.
 * Les créneaux où la lineup complète est dispo s'allument en vert ; un clic propose d'y caler un scrim.
 * À droite : les créneaux suggérés pour la durée choisie.
 */
export default function TeamHeatmap({
  week,
  events,
  slots,
  players,
  required,
  todayIndex,
  onSchedule,
}: {
  week: string;
  events: WeekEvent[];
  slots: Slot[];
  players: Player[];
  required: number;
  todayIndex?: number;
  onSchedule: (day: number, from: number, to: number, type?: EventType) => void;
}) {
  const [hover, setHover] = useState<{ day: number; slot: number } | null>(null);
  const cells = consolidate(slots, players, required);
  const windows = playableWindows(cells, 2);
  const windowOf = (day: number, slot: number) => windows.find((w) => w.day === day && slot >= w.from && slot < w.to);
  const who = (day: number, slot: number, status: string) =>
    slots.filter((s) => s.day === day && s.slot === slot && s.status === status).map((s) => players.find((p) => p.id === s.player_id)?.name ?? "?");
  const missing = players.filter((p) => !slots.some((s) => s.player_id === p.id));

  const detail = hover ?? (windows[0] ? { day: windows[0].day, slot: windows[0].from } : null);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
      <div>
        <div className="grid select-none grid-cols-[2.75rem_repeat(7,minmax(0,1fr))] gap-0.5 sm:gap-1" onMouseLeave={() => setHover(null)}>
          <div />
          {DAYS.map((d, i) => (
            <div key={d} className={`pb-1 text-center text-[11px] font-semibold uppercase ${i === todayIndex ? "text-accent" : "text-gray-400"}`}>
              {d}
            </div>
          ))}
          {Array.from({ length: SLOT_COUNT }, (_, slot) => (
            <HeatRow key={slot} slot={slot}>
              {DAYS.map((_, day) => {
                const c = cells.get(slotKey(day, slot))!;
                const ratio = Math.min(1, c.yes / Math.max(1, required));
                const win = windowOf(day, slot);
                return (
                  <button
                    key={day}
                    type="button"
                    onMouseEnter={() => setHover({ day, slot })}
                    onFocus={() => setHover({ day, slot })}
                    onClick={() => (win ? onSchedule(day, slot, win.to) : setHover({ day, slot }))}
                    title={`${DAYS[day]} ${slotLabel(slot)} : ${c.yes}/${required} dispos${c.full ? " — lineup complète" : ""}`}
                    aria-label={`${DAYS[day]} ${slotLabel(slot)} : ${c.yes} sur ${required} disponibles${win ? ", cliquer pour caler un scrim" : ""}`}
                    className={`relative h-7 rounded-[4px] border text-[10px] font-bold tabular-nums transition sm:h-8 ${slot % 2 === 0 ? "mt-0.5" : ""} ${win ? "cursor-pointer hover:brightness-125" : ""}`}
                    style={
                      c.full
                        ? { background: "#1f6b45", borderColor: "#2f8a5c", color: "#e7f6ee" }
                        : c.yes
                          ? { background: `color-mix(in oklab, var(--accent) ${Math.round(12 + ratio * 38)}%, var(--surface))`, borderColor: "var(--line-strong)", color: "var(--foreground)" }
                          : { background: "var(--sunken)", borderColor: "var(--line)", color: "var(--subtle)" }
                    }
                  >
                    {c.yes || ""}
                  </button>
                );
              })}
            </HeatRow>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-gray-400">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm" style={{ background: "#1f6b45" }} /> Lineup complète ({required})
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-accent/30" /> Une partie de l&apos;équipe
          </span>
          <span>Le chiffre = joueurs disponibles</span>
        </div>
      </div>

      <aside className="space-y-3">
        <SlotSuggestions
          week={week}
          slots={slots}
          players={players}
          required={required}
          events={events}
          onSchedule={onSchedule}
        />

        {detail && (
          <div className="card p-4 text-sm">
            <h3 className="font-display text-sm font-semibold">
              {DAYS[detail.day]} {slotLabel(detail.slot)}
            </h3>
            {(["YES", "MAYBE", "NO"] as const).map((s) => {
              const names = who(detail.day, detail.slot, s);
              return (
                <p key={s} className="mt-1.5 text-xs">
                  <span className="font-semibold" style={{ color: { YES: "#4f9e72", MAYBE: "#cf9440", NO: "#d0595f" }[s] }}>
                    {{ YES: "Dispo", MAYBE: "Incertain", NO: "Indispo" }[s]} :
                  </span>{" "}
                  <span className="text-gray-300">{names.join(", ") || "—"}</span>
                </p>
              );
            })}
          </div>
        )}

        {missing.length > 0 && (
          <p className="rounded-lg border border-dashed border-line p-3 text-xs text-gray-400">
            Pas encore rempli cette semaine : <span className="text-gray-200">{missing.map((p) => p.name).join(", ")}</span>
          </p>
        )}
      </aside>
    </div>
  );
}

function HeatRow({ slot, children }: { slot: number; children: React.ReactNode }) {
  return (
    <>
      <div className={`flex items-center text-[10px] tabular-nums text-gray-500 ${slot % 2 === 0 ? "mt-0.5" : ""}`}>{slot % 2 === 0 ? slotLabel(slot) : ""}</div>
      {children}
    </>
  );
}
