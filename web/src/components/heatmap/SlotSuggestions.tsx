"use client";

import { useMemo, useState } from "react";
import type { EventType } from "@/lib/constants";
import { DAYS, SLOT_COUNT, SLOT_MINUTES, slotLabel, slotStart, suggestSlots, type Slot, type Suggestion } from "@/lib/heatmap";
import { EVENT_TYPE_INFO } from "@/lib/labels";

export type WeekEvent = { id: number; title: string; start_at: string; end_at: string };

const LENGTHS = [
  [2, "1 h"],
  [3, "1 h 30"],
  [4, "2 h"],
  [6, "3 h"],
] as const;
const TYPES: EventType[] = ["SCRIM", "MATCH", "TRAINING"];

const LEVEL: Record<Suggestion["level"], { label: (s: Suggestion) => string; color: string }> = {
  full: { label: () => "Lineup complète", color: "#4fb07a" },
  maybe: { label: (s) => `Avec ${s.uncertain.length} incertain${s.uncertain.length > 1 ? "s" : ""}`, color: "#e0a43a" },
  short: { label: (s) => `Il manque ${s.missing} joueur${s.missing > 1 ? "s" : ""}`, color: "#9ca3af" },
};

/**
 * Créneaux suggérés : les meilleurs moments de la semaine pour la durée choisie,
 * hors créneaux passés et hors événements déjà au planning de l'équipe.
 */
export default function SlotSuggestions({
  week,
  slots,
  players,
  required,
  events,
  onSchedule,
}: {
  week: string;
  slots: Slot[];
  players: { id: number; name: string; is_sub: number }[];
  required: number;
  events: WeekEvent[];
  onSchedule: (day: number, from: number, to: number, type: EventType) => void;
}) {
  const [length, setLength] = useState<number>(4);
  const [type, setType] = useState<EventType>("SCRIM");
  const [now] = useState(() => Date.now());

  const suggestions = useMemo(() => {
    const ranges = events.map((e) => [new Date(e.start_at).getTime(), new Date(e.end_at).getTime()]);
    const isBlocked = (day: number, slot: number) => {
      const start = slotStart(week, day, slot).getTime();
      const end = start + SLOT_MINUTES * 60_000;
      return start < now || ranges.some(([a, b]) => a < end && start < b);
    };
    return suggestSlots({ slots, players, required, length, isBlocked });
  }, [week, slots, players, required, length, events, now]);

  const end = (s: Suggestion) => (s.to === SLOT_COUNT ? "00:00" : slotLabel(s.to));

  return (
    <div className="card p-4">
      <h3 className="font-display text-sm font-semibold">Créneaux suggérés</h3>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="text-xs text-gray-400">
          Durée
          <select className="input mt-1 py-1.5 text-sm" value={length} onChange={(e) => setLength(Number(e.target.value))}>
            {LENGTHS.map(([n, label]) => (
              <option key={n} value={n}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-gray-400">
          Type
          <select className="input mt-1 py-1.5 text-sm" value={type} onChange={(e) => setType(e.target.value as EventType)}>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {EVENT_TYPE_INFO[t].label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {suggestions.length ? (
        <ul className="mt-3 divide-y divide-line">
          {suggestions.map((s) => (
            <li key={`${s.day}-${s.from}`} className="py-2.5 first:pt-0 last:pb-0">
              <div className="flex items-center gap-2">
                <span className="flex-1 text-sm">
                  <span className="font-semibold">{DAYS[s.day]}</span> {slotLabel(s.from)} - {end(s)}
                </span>
                <button
                  className="rounded-md bg-accent px-2 py-1 text-xs font-semibold text-ink hover:bg-accent-strong"
                  onClick={() => onSchedule(s.day, s.from, s.to, type)}
                >
                  Créer
                </button>
              </div>
              <p className="mt-0.5 text-xs font-medium" style={{ color: LEVEL[s.level].color }}>
                {LEVEL[s.level].label(s)}
              </p>
              <p className="mt-0.5 text-xs text-gray-400">
                {s.sure.join(", ")}
                {s.uncertain.length > 0 && <span className="text-gray-500"> · incertains : {s.uncertain.join(", ")}</span>}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-gray-500">
          Aucun créneau de cette durée cette semaine : pas assez de dispos, ou les créneaux libres sont déjà passés ou pris. Essaie une durée plus courte ou
          la semaine suivante.
        </p>
      )}
    </div>
  );
}
