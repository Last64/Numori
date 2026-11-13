"use client";

import { MapPin, Search } from "lucide-react";
import { EventTypeIcon } from "@/components/icons";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { EVENT_TYPES, type EventType } from "@/lib/constants";
import { fmtDayShort, fmtTime } from "@/lib/dates";
import { EVENT_TYPE_INFO } from "@/lib/labels";
import type { SearchResults, TeamWithPlayers } from "@/lib/queries";
import { highlight, normalize, searchTerms } from "@/lib/text";

type Period = "all" | "upcoming" | "past";
type Item = { key: string; href: string };

const RECENT_KEY = "planning:recent-searches";
const EMPTY: SearchResults = { events: [], eventCount: 0, teams: [], players: [] };

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((s) => typeof s === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
}
function writeRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {}
}

function Highlight({ text, terms }: { text: string; terms: string[] }) {
  return (
    <>
      {highlight(text, terms).map((p, i) =>
        p.match ? (
          <mark key={i} className="rounded-sm bg-accent/25 text-inherit">
            {p.text}
          </mark>
        ) : (
          p.text
        ),
      )}
    </>
  );
}

/** Un extrait des notes autour du premier mot trouvé */
function snippet(notes: string | null, terms: string[]) {
  if (!notes || !terms.length) return null;
  const norm = normalize(notes);
  const at = Math.min(...terms.map((t) => norm.indexOf(t)).filter((i) => i >= 0));
  if (!Number.isFinite(at)) return null;
  const from = Math.max(0, at - 30);
  return (from > 0 ? "…" : "") + notes.slice(from, at + 60).replace(/\s+/g, " ") + (at + 60 < notes.length ? "…" : "");
}

export default function SearchPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [types, setTypes] = useState<EventType[]>([]);
  const [teamId, setTeamId] = useState<number | "">("");
  const [period, setPeriod] = useState<Period>("all");
  const [teams, setTeams] = useState<TeamWithPlayers[]>([]);
  const [results, setResults] = useState<SearchResults>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>(readRecent);
  const listRef = useRef<HTMLDivElement>(null);

  const terms = useMemo(() => searchTerms(q), [q]);
  const hasQuery = terms.length > 0 || types.length > 0 || teamId !== "" || period !== "all";

  useEffect(() => {
    api<TeamWithPlayers[]>("/api/teams")
      .then(setTeams)
      .catch(() => {});
  }, []);

  // recherche pendant la frappe, avec un petit délai pour ne pas interroger le serveur à chaque touche
  useEffect(() => {
    if (!hasQuery) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      const sp = new URLSearchParams({ q, period });
      if (types.length) sp.set("types", types.join(","));
      if (teamId) sp.set("teamId", String(teamId));
      setLoading(true);
      api<SearchResults>(`/api/search?${sp}`, { signal: ctrl.signal })
        .then((r) => {
          setResults(r);
          setActive(0);
        })
        .catch(() => {})
        .finally(() => !ctrl.signal.aborted && setLoading(false));
    }, 180);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, types, teamId, period, hasQuery]);

  const shown = hasQuery ? results : EMPTY;
  const items: Item[] = [
    ...shown.events.map((e) => ({ key: `e${e.id}`, href: `/matchs/${e.id}` })),
    ...shown.teams.map((t) => ({ key: `t${t.id}`, href: `/equipes?equipe=${t.id}` })),
    ...shown.players.map((p) => ({ key: `p${p.id}`, href: `/equipes?equipe=${p.team_id}` })),
  ];
  const indexOf = (key: string) => items.findIndex((i) => i.key === key);

  function open(item: Item | undefined) {
    if (!item) return;
    const s = q.trim();
    if (s) {
      const next = [s, ...recent.filter((r) => r !== s)].slice(0, 6);
      setRecent(next);
      writeRecent(next);
    }
    onClose();
    router.push(item.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!items.length) return;
      const next = (active + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      setActive(next);
      listRef.current?.querySelector(`[data-idx="${next}"]`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      open(items[active]);
    }
  }

  const row = (key: string) => {
    const idx = indexOf(key);
    return {
      "data-idx": idx,
      onMouseEnter: () => setActive(idx),
      onClick: () => open(items[idx]),
      className: `flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left ${idx === active ? "bg-line" : ""}`,
    };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 p-4 pt-[10vh]" onMouseDown={onClose}>
      <div
        className="flex max-h-[75vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-line bg-surface"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
        role="dialog"
        aria-label="Recherche"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-4 w-4 text-gray-500" aria-hidden />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Chercher un événement, un adversaire, une équipe, un joueur…"
            className="flex-1 bg-transparent py-3.5 text-sm outline-none placeholder:text-gray-500"
            aria-label="Rechercher"
          />
          {loading && <span className="text-xs text-gray-500">…</span>}
          <kbd className="rounded border border-line px-1.5 text-xs text-gray-500">Échap</kbd>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-4 py-2 text-xs">
          {EVENT_TYPES.map((t) => {
            const on = types.includes(t);
            const info = EVENT_TYPE_INFO[t];
            return (
              <button
                key={t}
                onClick={() => setTypes(on ? types.filter((x) => x !== t) : [...types, t])}
                className={`rounded-md border px-2 py-0.5 ${on ? "text-white" : "border-line text-gray-400 hover:text-white"}`}
                style={on ? { background: `color-mix(in oklab, ${info.color} 25%, var(--surface))`, borderColor: info.color } : undefined}
                aria-pressed={on}
              >
                <EventTypeIcon type={t} colored={!on} /> {info.label}
              </button>
            );
          })}
          <select
            value={teamId}
            onChange={(e) => setTeamId(e.target.value ? Number(e.target.value) : "")}
            className="ml-auto rounded border border-line bg-transparent px-1.5 py-0.5 text-gray-300 [&>option]:bg-surface"
            aria-label="Équipe"
          >
            <option value="">Toutes les équipes</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <div className="flex rounded border border-line">
            {(
              [
                ["all", "Tout"],
                ["upcoming", "À venir"],
                ["past", "Passés"],
              ] as const
            ).map(([v, label]) => (
              <button key={v} onClick={() => setPeriod(v)} className={`px-2 py-0.5 ${period === v ? "bg-accent font-semibold text-ink" : "text-gray-400 hover:text-white"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <div ref={listRef} className="flex-1 overflow-y-auto p-2">
          {!hasQuery && (
            <div className="space-y-3 p-2 text-sm">
              {recent.length > 0 && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="label mb-0">Recherches récentes</span>
                    <button
                      className="text-xs text-gray-500 hover:text-white"
                      onClick={() => {
                        setRecent([]);
                        writeRecent([]);
                      }}
                    >
                      Effacer
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recent.map((r) => (
                      <button key={r} onClick={() => setQ(r)} className="rounded-md bg-raised px-2.5 py-1 text-gray-300 hover:bg-raised">
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <p className="text-gray-500">
                Tape un mot : titre, adversaire, lieu, notes, équipe, joueur ou type. Les accents et majuscules ne comptent pas, plusieurs mots
                doivent tous apparaître, et <code className="text-gray-400">&quot;deux mots&quot;</code> cherche l&apos;expression exacte. Les filtres
                marchent aussi sans mot (par ex. tous les scrims à venir).
              </p>
            </div>
          )}

          {hasQuery && !loading && items.length === 0 && <p className="py-10 text-center text-sm text-gray-500">Aucun résultat.</p>}

          {shown.events.length > 0 && (
            <section>
              <div className="label px-3 pt-1">
                Événements · {shown.eventCount}
                {shown.eventCount > shown.events.length && ` (${shown.events.length} affichés)`}
              </div>
              {shown.events.map((e) => {
                const info = EVENT_TYPE_INFO[e.type];
                const start = new Date(e.start_at);
                const past = new Date(e.end_at) < new Date();
                const extract = snippet(e.notes, terms);
                return (
                  <button key={e.id} {...row(`e${e.id}`)}>
                    <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: e.team.color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        <Highlight text={e.title} terms={terms} />
                      </span>
                      <span className="block truncate text-xs text-gray-400">
                        <span style={{ color: info.color }}>
                          <EventTypeIcon type={e.type} /> <Highlight text={info.label} terms={terms} />
                        </span>
                        {" · "}
                        <Highlight text={e.team.name} terms={terms} />
                        {e.opponent && (
                          <>
                            {" · vs "}
                            <Highlight text={e.opponent} terms={terms} />
                          </>
                        )}
                        {e.location && (
                          <>
                            {" · "}
                            <MapPin className="inline h-3 w-3" aria-hidden />{" "}
                            <Highlight text={e.location} terms={terms} />
                          </>
                        )}
                      </span>
                      {extract && (
                        <span className="mt-0.5 block truncate text-xs text-gray-500">
                          <Highlight text={extract} terms={terms} />
                        </span>
                      )}
                    </span>
                    <span className={`shrink-0 text-right text-xs ${past ? "text-gray-500" : "text-gray-300"}`}>
                      <span className="block first-letter:uppercase">{fmtDayShort(start)}</span>
                      {fmtTime(start)}
                    </span>
                  </button>
                );
              })}
            </section>
          )}

          {shown.teams.length > 0 && (
            <section>
              <div className="label px-3 pt-3">Équipes</div>
              {shown.teams.map((t) => (
                <button key={t.id} {...row(`t${t.id}`)}>
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: t.color }} />
                  <span className="text-sm">
                    <Highlight text={t.name} terms={terms} />
                    {t.game && (
                      <span className="text-gray-500">
                        {" · "}
                        <Highlight text={t.game} terms={terms} />
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </section>
          )}

          {shown.players.length > 0 && (
            <section>
              <div className="label px-3 pt-3">Joueurs et staff</div>
              {shown.players.map((p) => (
                <button key={p.id} {...row(`p${p.id}`)}>
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.team_color }} />
                  <span className="text-sm">
                    <Highlight text={p.name} terms={terms} />
                    {p.role && (
                      <span className="text-gray-400">
                        {" · "}
                        <Highlight text={p.role} terms={terms} />
                      </span>
                    )}
                    <span className="text-gray-500">
                      {" · "}
                      <Highlight text={p.team_name} terms={terms} />
                    </span>
                  </span>
                </button>
              ))}
            </section>
          )}
        </div>

        <div className="flex gap-4 border-t border-line px-4 py-2 text-xs text-gray-500">
          <span>↑↓ naviguer</span>
          <span>Entrée ouvrir</span>
          <span className="ml-auto">Ctrl K ou / pour ouvrir</span>
        </div>
      </div>
    </div>
  );
}
