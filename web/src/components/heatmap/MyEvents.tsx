"use client";

import { useCallback, useEffect, useState } from "react";
import { AvailabilityIcon, EventTypeIcon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { AVAILABILITY, type AvailabilityStatus, type EventType } from "@/lib/constants";
import { AVAILABILITY_INFO } from "@/lib/labels";
import type { PlayerEvent } from "@/lib/playerPage";

type MyEvent = Omit<PlayerEvent, "type" | "mine"> & { type: EventType; mine: AvailabilityStatus | null };

const when = (e: MyEvent) => {
  const s = new Date(e.start_at);
  const day = s.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const t = (d: Date) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${t(s)} - ${t(new Date(e.end_at))}`;
};

/** Les 3 prochaines semaines de l'équipe : le joueur répond présent, peut-être, absent ou remplaçant */
export default function MyEvents({ token, initial }: { token: string; initial: MyEvent[] | null }) {
  const toast = useToast();
  const [events, setEvents] = useState<MyEvent[] | null>(initial);

  const load = useCallback(
    () =>
      fetch(`/api/me/events?t=${encodeURIComponent(token)}`)
        .then((r) => (r.ok ? r.json() : []))
        .then(setEvents),
    [token],
  );
  useEffect(() => {
    if (initial) return;
    load().catch(() => setEvents([]));
  }, [load, initial]);

  async function answer(e: MyEvent, status: AvailabilityStatus) {
    setEvents((list) => list?.map((x) => (x.id === e.id ? { ...x, mine: status } : x)) ?? null);
    const res = await fetch(`/api/me/events?t=${encodeURIComponent(token)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId: e.id, status }),
    }).catch(() => null);
    if (!res?.ok) {
      toast("Réponse non enregistrée, réessaie", "error");
      load();
    } else load();
  }

  return (
    <section className="card space-y-3 p-4 sm:p-5">
      <h2 className="font-display text-[15px]">Prochains événements</h2>
      {!events && <p className="text-sm text-gray-500">Chargement…</p>}
      {events?.length === 0 && <p className="text-sm text-gray-500">Rien de prévu dans les 3 prochaines semaines.</p>}
      <ul className="divide-y divide-line">
        {events?.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 font-medium">
                <EventTypeIcon type={e.type} /> {e.title}
                {e.convened ? (
                  <span className={`rounded px-1.5 py-px text-[11px] font-semibold ${e.mine ? "bg-raised text-gray-300" : "bg-amber-400/15 text-amber-300"}`}>
                    {e.mine ? "Convoqué" : "Convoqué, réponse attendue"}
                  </span>
                ) : (
                  <span className="rounded bg-raised px-1.5 py-px text-[11px] text-gray-500">Non convoqué</span>
                )}
              </div>
              <div className="text-xs text-gray-400">
                {when(e)}
                {e.location ? ` · ${e.location}` : ""} · {e.present} présent{e.present > 1 ? "s" : ""}
              </div>
            </div>
            <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={`Ma réponse pour ${e.title}`}>
              {AVAILABILITY.map((s) => {
                const on = e.mine === s;
                const info = AVAILABILITY_INFO[s];
                return (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => answer(e, s)}
                    className="flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-xs transition"
                    style={on ? { borderColor: info.color, background: `color-mix(in oklab, ${info.color} 15%, var(--surface))`, color: "white" } : { borderColor: "var(--line)", color: "#9ca3af" }}
                  >
                    <AvailabilityIcon status={s} colored={on} /> {info.label}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
