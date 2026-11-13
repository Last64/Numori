"use client";

import { ArrowLeft, CalendarDays, Inbox, MessageSquare, Search, Trash2 } from "lucide-react";
import { CategoryIcon } from "@/components/icons";
import { useCallback, useEffect, useState } from "react";
import { notifySupportChanged } from "@/components/Nav";
import { PriorityBadge, StatusPill, timeAgo } from "@/components/support/badges";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import type { EventWithDetails, TeamWithPlayers } from "@/lib/queries";
import {
  ACTIVE_STATUSES,
  CATEGORY_INFO,
  PRIORITY_INFO,
  STATUS_INFO,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type Ticket,
  type TicketCategory,
  type TicketPriority,
  type TicketStatus,
} from "@/lib/support";

type StatusFilter = "active" | "all" | TicketStatus;

const fullDate = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/**
 * Boîte de réception : la liste à gauche, le ticket ouvert à droite.
 * Sur mobile, l'un ou l'autre selon qu'un ticket est ouvert.
 */
export function TicketsInbox({ selected, onSelect, onNew }: { selected: number | null; onSelect: (id: number | null) => void; onNew: () => void }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [status, setStatus] = useState<StatusFilter>("active");
  const [category, setCategory] = useState<TicketCategory | "">("");
  const [priority, setPriority] = useState<TicketPriority | "">("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const sp = new URLSearchParams();
    if (status === "active") sp.set("status", ACTIVE_STATUSES.join(","));
    else if (status !== "all") sp.set("status", status);
    if (category) sp.set("category", category);
    if (priority) sp.set("priority", priority);
    if (q.trim()) sp.set("q", q.trim());
    try {
      const res = await api<{ tickets: Ticket[] }>(`/api/support/tickets?${sp}`);
      setTickets(res.tickets);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [status, category, priority, q]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const changed = () => {
    load();
    notifySupportChanged();
  };

  return (
    <div className="grid min-h-[70vh] overflow-hidden rounded-lg border border-line bg-surface lg:grid-cols-[22rem_minmax(0,1fr)]">
      {/* liste */}
      <div className={`flex min-h-0 flex-col border-line lg:border-r ${selected ? "hidden lg:flex" : "flex"}`}>
        <div className="space-y-2 border-b border-line p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden />
            <input className="input pl-8" placeholder="Rechercher un ticket" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un ticket" />
          </div>
          <div className="-mx-1 flex gap-0.5 overflow-x-auto px-1 [scrollbar-width:none]" role="radiogroup" aria-label="Statut">
            {(["active", "all", ...TICKET_STATUSES] as StatusFilter[]).map((s) => (
              <button
                key={s}
                role="radio"
                aria-checked={status === s}
                onClick={() => setStatus(s)}
                className={`shrink-0 rounded-md px-2 py-1 text-xs transition ${status === s ? "bg-raised font-semibold text-white" : "text-gray-400 hover:text-white"}`}
              >
                {s === "active" ? "À traiter" : s === "all" ? "Tous" : STATUS_INFO[s].label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select className="input py-1.5 text-xs" value={category} onChange={(e) => setCategory(e.target.value as TicketCategory | "")} aria-label="Catégorie">
              <option value="">Toutes catégories</option>
              {TICKET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_INFO[c].label}
                </option>
              ))}
            </select>
            <select className="input py-1.5 text-xs" value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority | "")} aria-label="Urgence">
              <option value="">Toutes urgences</option>
              {TICKET_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_INFO[p].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
          {error && (
            <li className="p-3 text-sm text-red-300">
              {error}{" "}
              <button className="underline" onClick={load}>
                Réessayer
              </button>
            </li>
          )}
          {loading && !tickets.length && <li className="p-6 text-center text-sm text-gray-500">Chargement…</li>}
          {!loading && !error && !tickets.length && (
            <li className="p-8 text-center text-sm text-gray-500">
              <Inbox className="mx-auto mb-2 h-7 w-7 text-gray-600" aria-hidden />
              Aucun ticket ici.
              <button className="mt-3 block w-full text-accent hover:underline" onClick={onNew}>
                Ouvrir un ticket
              </button>
            </li>
          )}
          {tickets.map((t) => (
            <li key={t.id}>
              <button
                onClick={() => onSelect(t.id)}
                aria-current={selected === t.id ? "true" : undefined}
                className={`relative block w-full px-3 py-3 text-left transition ${selected === t.id ? "bg-raised" : "hover:bg-raised"}`}
              >
                <span className="absolute inset-y-0 left-0 w-0.5" style={{ background: PRIORITY_INFO[t.priority].color }} />
                <div className="flex items-center gap-2 text-[11px] text-gray-500">
                  <span className="font-mono">#{t.id}</span>
                  <StatusPill status={t.status} />
                  <span className="ml-auto">{timeAgo(t.updated_at)}</span>
                </div>
                <div className="mt-1 flex items-start gap-1.5 text-sm font-semibold leading-snug">
                  <CategoryIcon category={t.category} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400" />
                  <span className="line-clamp-2">{t.title}</span>
                </div>
                <div className="mt-1 truncate text-xs text-gray-500">
                  {t.reporter}
                  {t.team_name ? ` · ${t.team_name}` : ""}
                  {t.priority === "HIGH" || t.priority === "CRITICAL" ? ` · ${PRIORITY_INFO[t.priority].label}` : ""}
                </div>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* ticket ouvert */}
      <div className={`min-h-0 ${selected ? "block" : "hidden lg:block"}`}>
        {selected ? (
          <TicketDetail key={selected} id={selected} onBack={() => onSelect(null)} onChanged={changed} onDeleted={() => (changed(), onSelect(null))} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-10 text-center text-sm text-gray-500">
            <MessageSquare className="h-7 w-7 text-gray-600" aria-hidden />
            Choisis un ticket dans la liste pour le lire et le traiter.
          </div>
        )}
      </div>
    </div>
  );
}

/** Formulaire d'un nouveau ticket, en pleine largeur */
export function NewTicketForm({ onCancel, onCreated }: { onCancel: () => void; onCreated: (t: Ticket) => void }) {
  const toast = useToast();
  const [category, setCategory] = useState<TicketCategory>("BUG");
  const [priority, setPriority] = useState<TicketPriority>(CATEGORY_INFO.BUG.defaultPriority);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [teamId, setTeamId] = useState<number | "">("");
  const [eventId, setEventId] = useState<number | "">("");
  const [teams, setTeams] = useState<TeamWithPlayers[]>([]);
  const [events, setEvents] = useState<EventWithDetails[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const now = Date.now();
    Promise.all([
      api<TeamWithPlayers[]>("/api/teams"),
      api<EventWithDetails[]>(`/api/events?from=${new Date(now - 7 * 864e5).toISOString()}&to=${new Date(now + 14 * 864e5).toISOString()}`),
    ])
      .then(([t, e]) => {
        setTeams(t);
        setEvents(e);
      })
      .catch(() => {});
  }, []);

  const pick = (c: TicketCategory) => {
    setCategory(c);
    setPriority(CATEGORY_INFO[c].defaultPriority);
  };
  const teamEvents = events.filter((e) => !teamId || e.team_id === teamId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const t = await api<Ticket>("/api/support/tickets", {
        method: "POST",
        json: { category, priority, title, description, team_id: teamId || null, event_id: eventId || null },
      });
      notifySupportChanged();
      onCreated(t);
    } catch (err) {
      toast((err as Error).message, "error");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-6">
      <fieldset>
        <legend className="label">De quoi s&apos;agit-il ?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {TICKET_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => pick(c)}
              aria-pressed={category === c}
              className={`flex gap-3 rounded-lg border p-3 text-left transition ${category === c ? "border-accent/70 bg-accent/[0.06]" : "border-line hover:border-line-strong"}`}
            >
              <CategoryIcon category={c} className={`mt-0.5 h-4 w-4 ${category === c ? "text-accent" : "text-gray-400"}`} />
              <span>
                <span className="block text-sm font-semibold">{CATEGORY_INFO[c].label}</span>
                <span className="block text-xs text-gray-400">{CATEGORY_INFO[c].hint}</span>
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4">
        <div>
          <label className="label" htmlFor="t-title">
            Titre
          </label>
          <input id="t-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required placeholder="En une phrase" />
        </div>
        <div>
          <label className="label" htmlFor="t-desc">
            Détails
          </label>
          <textarea
            id="t-desc"
            className="input min-h-32"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={category === "BUG" ? "Ce que tu faisais, ce qui s'est passé, le message d'erreur" : "Contexte, joueurs concernés, liens, preuves"}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="t-priority">
            Urgence
          </label>
          <select id="t-priority" className="input" value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)}>
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_INFO[p].label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="t-team">
            Équipe
          </label>
          <select
            id="t-team"
            className="input"
            value={teamId}
            onChange={(e) => {
              setTeamId(e.target.value ? Number(e.target.value) : "");
              setEventId("");
            }}
          >
            <option value="">Aucune</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="t-event">
            Événement
          </label>
          <select id="t-event" className="input" value={eventId} onChange={(e) => setEventId(e.target.value ? Number(e.target.value) : "")}>
            <option value="">Aucun</option>
            {teamEvents.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {new Date(ev.start_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} · {ev.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex gap-2 border-t border-line pt-4">
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Annuler
        </button>
        <button className="btn-primary ml-auto" disabled={saving || !title.trim()}>
          {saving ? "Envoi…" : "Créer le ticket"}
        </button>
      </div>
    </form>
  );
}

/** Un ticket : la conversation à gauche, ses propriétés à droite */
function TicketDetail({ id, onBack, onChanged, onDeleted }: { id: number; onBack: () => void; onChanged: () => void; onDeleted: () => void }) {
  const toast = useToast();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Ticket>(`/api/support/tickets/${id}`)
      .then(setTicket)
      .catch((err) => setError((err as Error).message));
  }, [id]);

  async function patch(json: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      setTicket(await api<Ticket>(`/api/support/tickets/${id}`, { method: "PATCH", json }));
      toast(done);
      onChanged();
      return true;
    } catch (err) {
      toast((err as Error).message, "error");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm(`Supprimer le ticket #${id} ?`)) return;
    try {
      await api(`/api/support/tickets/${id}`, { method: "DELETE" });
      toast(`Ticket #${id} supprimé`);
      onDeleted();
    } catch (err) {
      toast((err as Error).message, "error");
    }
  }

  if (error)
    return (
      <div className="p-6 text-sm text-red-300">
        {error}{" "}
        <button onClick={onBack} className="underline">
          Retour
        </button>
      </div>
    );
  if (!ticket) return <p className="p-10 text-center text-sm text-gray-500">Chargement…</p>;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="border-b border-line p-4">
        <button onClick={onBack} className="mb-2 flex items-center gap-1 text-sm text-gray-400 hover:text-white lg:hidden">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Tickets
        </button>
        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
          <span className="font-mono">#{ticket.id}</span>
          <StatusPill status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
        </div>
        <h2 className="mt-2 text-lg font-semibold leading-snug">{ticket.title}</h2>
      </header>

      <div className="grid min-h-0 flex-1 xl:grid-cols-[minmax(0,1fr)_15rem]">
        {/* conversation */}
        <div className="flex min-h-0 flex-col">
          <ol className="flex-1 space-y-3 overflow-y-auto p-4">
            <li className="rounded-lg border border-line bg-raised p-3 text-sm">
              <div className="mb-1 flex items-center gap-1.5 text-xs text-gray-500">
                {ticket.source === "discord" && <MessageSquare className="h-3 w-3" aria-label="via Discord" />}
                <span className="font-medium text-gray-300">{ticket.reporter}</span> · {fullDate(ticket.created_at)}
              </div>
              <p className="whitespace-pre-wrap text-gray-200">{ticket.description || <span className="text-gray-500">Pas de détails.</span>}</p>
            </li>
            {(ticket.messages ?? []).map((m) =>
              m.kind === "status" ? (
                <li key={m.id} className="flex items-center gap-2 px-1 text-xs text-gray-500">
                  <span className="h-px flex-1 bg-line" />
                  {m.body} · {m.author} · {timeAgo(m.created_at)}
                  <span className="h-px flex-1 bg-line" />
                </li>
              ) : (
                <li key={m.id} className="rounded-lg border border-line p-3 text-sm">
                  <div className="mb-1 text-xs text-gray-500">
                    <span className="font-medium text-gray-300">{m.author}</span> · {fullDate(m.created_at)}
                  </div>
                  <p className="whitespace-pre-wrap">{m.body}</p>
                </li>
              ),
            )}
          </ol>
          <form
            className="border-t border-line p-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await patch({ comment }, "Réponse ajoutée")) setComment("");
            }}
          >
            <label htmlFor="t-comment" className="sr-only">
              Répondre
            </label>
            <textarea id="t-comment" className="input min-h-20" placeholder="Répondre ou noter ce qui a été fait" value={comment} onChange={(e) => setComment(e.target.value)} />
            <div className="mt-2 flex justify-end">
              <button className="btn-primary" disabled={busy || !comment.trim()}>
                Envoyer
              </button>
            </div>
          </form>
        </div>

        {/* propriétés */}
        <aside className="space-y-4 border-line p-4 text-sm xl:border-l">
          <div>
            <label className="label" htmlFor="t-status">
              Statut
            </label>
            <select id="t-status" className="input" value={ticket.status} disabled={busy} onChange={(e) => patch({ status: e.target.value }, `Ticket #${id} : ${STATUS_INFO[e.target.value as TicketStatus].label}`)}>
              {TICKET_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_INFO[s].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="t-prio">
              Urgence
            </label>
            <select id="t-prio" className="input" value={ticket.priority} disabled={busy} onChange={(e) => patch({ priority: e.target.value }, "Urgence mise à jour")}>
              {TICKET_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_INFO[p].label}
                </option>
              ))}
            </select>
          </div>
          <dl className="space-y-2 border-t border-line pt-4 text-xs">
            <div>
              <dt className="text-gray-500">Catégorie</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 text-gray-200">
                <CategoryIcon category={ticket.category} className="h-3.5 w-3.5" /> {CATEGORY_INFO[ticket.category].label}
              </dd>
            </div>
            <div>
              <dt className="text-gray-500">Signalé par</dt>
              <dd className="mt-0.5 text-gray-200">
                {ticket.reporter}
                {ticket.source === "discord" ? " (Discord)" : ""}
              </dd>
            </div>
            {ticket.team_name && (
              <div>
                <dt className="text-gray-500">Équipe</dt>
                <dd className="mt-0.5 text-gray-200">{ticket.team_name}</dd>
              </div>
            )}
            {ticket.event_id && (
              <div>
                <dt className="text-gray-500">Événement</dt>
                <dd className="mt-0.5">
                  <a href={`/matchs/${ticket.event_id}`} className="inline-flex items-center gap-1 text-accent hover:underline">
                    <CalendarDays className="h-3.5 w-3.5" aria-hidden /> {ticket.event_title ?? "Ouvrir"}
                  </a>
                </dd>
              </div>
            )}
            <div>
              <dt className="text-gray-500">Ouvert</dt>
              <dd className="mt-0.5 text-gray-200">{fullDate(ticket.created_at)}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Dernière activité</dt>
              <dd className="mt-0.5 text-gray-200">{timeAgo(ticket.updated_at)}</dd>
            </div>
          </dl>
          <button type="button" onClick={remove} className="flex items-center gap-1.5 border-t border-line pt-4 text-xs text-gray-500 hover:text-red-400">
            <Trash2 className="h-3.5 w-3.5" aria-hidden /> Supprimer le ticket
          </button>
        </aside>
      </div>
    </div>
  );
}
