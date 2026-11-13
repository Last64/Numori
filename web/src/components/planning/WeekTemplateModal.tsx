"use client";

import { Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import { EVENT_TYPES, type EventType } from "@/lib/constants";
import { addDays } from "@/lib/dates";
import { EVENT_TYPE_INFO } from "@/lib/labels";
import type { EventWithDetails, TeamWithPlayers } from "@/lib/queries";
import type { WeekTemplate } from "@/lib/templates";

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const pad = (n: number) => String(n).padStart(2, "0");
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Date réelle d'un créneau dans la semaine qui commence `monday` (heure locale du navigateur, changements d'heure compris) */
function startOf(monday: Date, t: Pick<WeekTemplate, "day" | "start">) {
  const d = addDays(monday, t.day);
  const [h, m] = t.start.split(":").map(Number);
  d.setHours(h, m, 0, 0);
  return d;
}

/**
 * Semaine type : les créneaux habituels des équipes affichées.
 * On l'applique à la semaine affichée en un clic ; les créneaux déjà au planning ne sont pas recréés.
 */
export default function WeekTemplateModal({
  monday,
  teams,
  events,
  onClose,
  onApplied,
}: {
  monday: Date;
  teams: TeamWithPlayers[];
  events: EventWithDetails[];
  onClose: () => void;
  onApplied: () => void;
}) {
  const toast = useToast();
  const [items, setItems] = useState<WeekTemplate[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ team_id: teams[0]?.id ?? 0, type: "TRAINING" as EventType, title: "", day: 0, start: "20:00", minutes: 120 });

  useEffect(() => {
    api<WeekTemplate[]>("/api/templates")
      .then(setItems)
      .catch(() => setItems([]));
  }, []);

  const teamIds = teams.map((t) => t.id);
  const mine = (items ?? []).filter((t) => teamIds.includes(t.team_id));
  const teamOf = (id: number) => teams.find((t) => t.id === id);
  // déjà au planning : même équipe, même début et même titre
  const exists = (t: WeekTemplate) => events.some((e) => e.team_id === t.team_id && new Date(e.start_at).getTime() === startOf(monday, t).getTime() && e.title === t.title);
  const toCreate = mine.filter((t) => !exists(t));

  async function apply() {
    setBusy(true);
    let created = 0;
    try {
      for (const t of toCreate) {
        const start = startOf(monday, t);
        await api("/api/events", {
          method: "POST",
          json: { team_id: t.team_id, type: t.type, title: t.title, opponent: t.opponent, start_at: start.toISOString(), end_at: new Date(start.getTime() + t.minutes * 60_000).toISOString() },
        });
        created++;
      }
      toast(created ? `${created} événement${created > 1 ? "s" : ""} ajouté${created > 1 ? "s" : ""} au planning` : "Tout est déjà au planning", created ? "success" : "info");
      onApplied();
      onClose();
    } catch (err) {
      toast(`${created} ajouté(s), puis erreur : ${(err as Error).message}`, "error");
      onApplied();
    } finally {
      setBusy(false);
    }
  }

  /** La semaine affichée devient la semaine type de ces équipes */
  async function saveShownWeek() {
    if (!confirm("Remplacer la semaine type des équipes affichées par les événements de cette semaine ?")) return;
    const week = events.filter((e) => teamIds.includes(e.team_id));
    const list = week.map((e) => {
      const s = new Date(e.start_at);
      return {
        team_id: e.team_id,
        type: e.type,
        title: e.title,
        opponent: e.opponent,
        day: (s.getDay() + 6) % 7,
        start: hhmm(s),
        minutes: Math.max(15, Math.round((new Date(e.end_at).getTime() - s.getTime()) / 60_000)),
      };
    });
    try {
      setItems(await api<WeekTemplate[]>("/api/templates", { method: "PUT", json: { teamIds, items: list } }));
      toast(`Semaine type enregistrée (${list.length} créneau${list.length > 1 ? "x" : ""})`);
    } catch (err) {
      toast((err as Error).message, "error");
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/api/templates", { method: "POST", json: { ...form, title: form.title || EVENT_TYPE_INFO[form.type].label } });
      setItems(await api<WeekTemplate[]>("/api/templates"));
      setForm({ ...form, title: "" });
    } catch (err) {
      toast((err as Error).message, "error");
    }
  }

  async function remove(id: number) {
    await api(`/api/templates?id=${id}`, { method: "DELETE" });
    setItems((items ?? []).filter((t) => t.id !== id));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4" onClick={onClose}>
      <div className="card my-8 w-full max-w-2xl p-5" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Semaine type">
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <h2 className="text-lg font-semibold">Semaine type</h2>
            <p className="text-sm text-muted">Les créneaux habituels des équipes affichées, à appliquer à la semaine du planning en un clic.</p>
          </div>
          <button className="text-muted hover:text-foreground" onClick={onClose} aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>

        {items === null ? (
          <p className="mt-4 text-sm text-muted">Chargement…</p>
        ) : mine.length ? (
          <ul className="mt-4 divide-y divide-line rounded-md border border-line">
            {mine.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="w-20 shrink-0 text-muted">{DAYS[t.day]}</span>
                <span className="w-28 shrink-0 whitespace-nowrap font-mono text-xs tabular-nums">
                  {t.start} · {t.minutes >= 60 ? `${Math.floor(t.minutes / 60)} h${t.minutes % 60 ? ` ${t.minutes % 60}` : ""}` : `${t.minutes} min`}
                </span>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: teamOf(t.team_id)?.color }} aria-hidden />
                <span className="min-w-0 flex-1 truncate">
                  {t.title}
                  <span className="text-muted"> · {teamOf(t.team_id)?.name}</span>
                </span>
                {exists(t) && <span className="text-xs text-muted">déjà au planning</span>}
                <button className="text-muted hover:text-red-300" onClick={() => remove(t.id)} aria-label={`Retirer ${t.title}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-md border border-dashed border-line p-4 text-sm text-muted">
            Pas encore de semaine type. Ajoute des créneaux ci-dessous, ou enregistre la semaine affichée.
          </p>
        )}

        <form onSubmit={add} className="mt-4 grid gap-2 rounded-md border border-line bg-sunken p-3 sm:grid-cols-6">
          <select className="input sm:col-span-2" value={form.team_id} onChange={(e) => setForm({ ...form, team_id: Number(e.target.value) })} aria-label="Équipe">
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select className="input sm:col-span-2" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as EventType })} aria-label="Type">
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {EVENT_TYPE_INFO[t].label}
              </option>
            ))}
          </select>
          <input className="input sm:col-span-2" placeholder="Titre (facultatif)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={80} />
          <select className="input sm:col-span-2" value={form.day} onChange={(e) => setForm({ ...form, day: Number(e.target.value) })} aria-label="Jour">
            {DAYS.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
          <input type="time" className="input sm:col-span-1" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} aria-label="Heure" required />
          <select className="input sm:col-span-1" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: Number(e.target.value) })} aria-label="Durée">
            {[60, 90, 120, 150, 180, 240].map((m) => (
              <option key={m} value={m}>
                {m % 60 ? `${Math.floor(m / 60)} h 30` : `${m / 60} h`}
              </option>
            ))}
          </select>
          <button className="btn-ghost sm:col-span-2">Ajouter le créneau</button>
        </form>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button className="btn-ghost" onClick={saveShownWeek} disabled={!events.some((e) => teamIds.includes(e.team_id))}>
            Enregistrer la semaine affichée
          </button>
          <button className="btn-primary ml-auto" onClick={apply} disabled={busy || !toCreate.length}>
            {busy ? "Ajout…" : toCreate.length ? `Appliquer à cette semaine (${toCreate.length})` : "Rien à ajouter"}
          </button>
        </div>
      </div>
    </div>
  );
}
