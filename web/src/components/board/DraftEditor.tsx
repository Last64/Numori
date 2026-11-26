"use client";

import { ClipboardCopy, Copy, Lock, Plus, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/Toast";
import {
  DRAFT_STEPS,
  LANES,
  LANE_LABELS,
  MAX_DRAFT_TABS,
  POOL_TIERS,
  emptyDraft,
  lockedChampions,
  nextDraftStep,
  type BoardUnit,
  type Draft,
  type DraftBook,
  type DraftSide,
  type DraftStep,
  type Lane,
  type PoolEntry,
  type PoolTier,
} from "@/lib/boardModel";

/** Un joueur de l'équipe du tableau, avec son pool de champions */
export type DraftPlayer = { id: number; name: string; sub: boolean; pool: PoolEntry[] };

const SIDE_COLOR: Record<DraftSide, string> = { blue: "#3b82f6", red: "#e05a62" };
const TIER_COLOR: Record<PoolTier, string> = { 1: "var(--ok)", 2: "var(--accent)", 3: "var(--subtle)" };
const sameStep = (a: DraftStep | null, b: DraftStep | null) => !!a && !!b && a.side === b.side && a.kind === b.kind && a.i === b.i;
const LETTERS = "ABCDEFGHIJKLMNO";

/**
 * Draft LoL : un carnet d'onglets (scénarios d'une même game, games d'une série), bans et picks dans l'ordre des tournois.
 * En fearless, les champions pris dans les drafts jouées des games précédentes sont bloqués.
 * Chaque pick a sa lane ; de notre côté, le joueur qui le prend, et son pool de champions passe en premier.
 */
export default function DraftEditor({
  book,
  champions,
  roster,
  onChange,
  onPoolChange,
}: {
  book: DraftBook;
  champions: BoardUnit[] | null;
  roster: DraftPlayer[] | null;
  onChange: (b: DraftBook) => void;
  onPoolChange: (playerId: number, pool: PoolEntry[]) => void;
}) {
  const toast = useToast();
  const [tabIndex, setTabIndex] = useState(0);
  const [target, setTarget] = useState<DraftStep | null>(null);
  const [history, setHistory] = useState<DraftBook[]>([]);
  const [filter, setFilter] = useState("");
  const [role, setRole] = useState("");
  const [poolEdit, setPoolEdit] = useState<{ playerId: number; tier: PoolTier } | null>(null);

  const index = Math.min(tabIndex, book.tabs.length - 1);
  const tab = book.tabs[index];
  const next = nextDraftStep(tab);
  const active = target ?? next;
  const used = new Set([...tab.bans.blue, ...tab.bans.red, ...tab.picks.blue, ...tab.picks.red].filter(Boolean) as string[]);
  const locked = lockedChampions(book, tab);
  const champ = (id: string | null) => (id ? champions?.find((c) => c.id === id) : undefined);
  const player = (id: number | null) => (id ? roster?.find((p) => p.id === id) : undefined);
  const roles = [...new Set((champions ?? []).map((c) => c.role).filter(Boolean))].sort();
  const stepNumber = active ? DRAFT_STEPS.findIndex((s) => sameStep(s, active)) + 1 : 0;

  // le joueur du pick en cours (notre côté) : son pool passe en premier dans la liste
  const activePlayer = active?.kind === "picks" && tab.us === active.side ? player(tab.players[active.side][active.i]) : undefined;
  const editing = poolEdit ? player(poolEdit.playerId) : undefined;
  const poolMap = new Map((editing ?? activePlayer)?.pool.map((e) => [e.c, e.t]) ?? []);
  const shown = (champions ?? [])
    .filter((c) => (!filter || c.name.toLowerCase().includes(filter.toLowerCase())) && (!role || c.role === role))
    .sort((a, b) => (poolMap.get(a.id) ?? 9) - (poolMap.get(b.id) ?? 9));

  function commit(b: DraftBook) {
    setHistory((h) => [...h.slice(-39), book]);
    onChange(b);
  }
  const setTab = (t: Draft, keepHistory = true) => {
    const b = { ...book, tabs: book.tabs.map((x, i) => (i === index ? t : x)) };
    if (keepHistory) commit(b);
    else onChange(b);
  };

  function setSlot(step: DraftStep, id: string | null) {
    const list = [...tab[step.kind][step.side]];
    list[step.i] = id;
    setTab({ ...tab, [step.kind]: { ...tab[step.kind], [step.side]: list } });
  }
  function setPer<K extends "lanes" | "players">(key: K, side: DraftSide, i: number, value: Draft[K]["blue"][number]) {
    const list = [...tab[key][side]] as Draft[K]["blue"];
    list[i] = value;
    setTab({ ...tab, [key]: { ...tab[key], [side]: list } });
  }

  function pick(id: string) {
    if (poolEdit && editing) {
      const pool = editing.pool;
      const current = pool.find((e) => e.c === id);
      const updated =
        current?.t === poolEdit.tier ? pool.filter((e) => e.c !== id) : current ? pool.map((e) => (e.c === id ? { ...e, t: poolEdit.tier } : e)) : [...pool, { c: id, t: poolEdit.tier }];
      onPoolChange(editing.id, updated);
      return;
    }
    if (!active || used.has(id) || locked.has(id)) return;
    setSlot(active, id);
    setTarget(null);
    setFilter("");
  }

  // onglets : un scénario de plus pour la même game, ou la game suivante de la série
  function addScenario() {
    const sameGame = book.tabs.filter((t) => t.game === tab.game).length;
    const copy: Draft = { ...structuredClone(tab), name: `Game ${tab.game} · plan ${LETTERS[sameGame] ?? sameGame + 1}`, played: false };
    commit({ ...book, tabs: [...book.tabs, copy] });
    setTabIndex(book.tabs.length);
  }
  function addGame() {
    const game = Math.min(5, Math.max(...book.tabs.map((t) => t.game)) + 1);
    commit({ ...book, tabs: [...book.tabs, emptyDraft(tab.blueName, tab.redName, { us: tab.us, game })] });
    setTabIndex(book.tabs.length);
  }
  function removeTab() {
    if (book.tabs.length < 2 || !confirm(`Supprimer « ${tab.name} » ?`)) return;
    commit({ ...book, tabs: book.tabs.filter((_, i) => i !== index) });
    setTabIndex(Math.max(0, index - 1));
    setTarget(null);
  }

  function summary() {
    const name = (c: string | null) => champ(c)?.name ?? c ?? "-";
    const picks = (side: DraftSide) =>
      tab.picks[side]
        .map((c, i) => {
          const extra = [tab.lanes[side][i] && LANE_LABELS[tab.lanes[side][i]!], tab.us === side && player(tab.players[side][i])?.name].filter(Boolean).join(", ");
          return extra ? `${name(c)} (${extra})` : name(c);
        })
        .join(", ");
    const text = [
      `**${tab.name}**${book.fearless ? " · fearless" : ""}`,
      `**${tab.blueName}** (bleu) : picks ${picks("blue")} | bans ${tab.bans.blue.map(name).join(", ")}`,
      `**${tab.redName}** (rouge) : picks ${picks("red")} | bans ${tab.bans.red.map(name).join(", ")}`,
      tab.notes && `\n${tab.notes}`,
    ]
      .filter(Boolean)
      .join("\n");
    navigator.clipboard.writeText(text).then(
      () => toast("Résumé copié, colle-le dans Discord"),
      () => toast("Copie impossible", "error"),
    );
  }

  function column(side: DraftSide) {
    const name = side === "blue" ? "blueName" : "redName";
    const ours = tab.us === side;
    return (
      <div className="space-y-3">
        <div>
          <input
            className="input py-1.5 font-semibold"
            style={{ borderColor: SIDE_COLOR[side] + "88" }}
            value={tab[name]}
            maxLength={40}
            aria-label={side === "blue" ? "Équipe côté bleu" : "Équipe côté rouge"}
            onChange={(e) => setTab({ ...tab, [name]: e.target.value }, false)}
          />
          {ours && <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-gray-500">Notre côté</p>}
        </div>
        <div>
          <span className="label">Bans</span>
          <div className="grid grid-cols-5 gap-1">{tab.bans[side].map((c, i) => banSlot({ side, kind: "bans", i }, c))}</div>
        </div>
        <div>
          <span className="label">Picks</span>
          <div className="space-y-1">{tab.picks[side].map((c, i) => pickSlot({ side, kind: "picks", i }, c, ours))}</div>
        </div>
      </div>
    );
  }

  const chooseStep = (step: DraftStep) => setTarget(sameStep(target, step) ? null : step);

  function banSlot(step: DraftStep, id: string | null) {
    const c = champ(id);
    const on = sameStep(active, step);
    return (
      <button
        key={`ban-${step.i}`}
        type="button"
        onClick={() => chooseStep(step)}
        aria-pressed={on}
        title={c?.name ?? (on ? "Case en cours" : "Choisir cette case")}
        className="aspect-square overflow-hidden rounded-md border-2 bg-raised"
        style={{ borderColor: on ? SIDE_COLOR[step.side] : "var(--line)" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {c && <img src={c.icon} alt={c.name} className="h-full w-full grayscale" />}
      </button>
    );
  }

  function pickSlot(step: DraftStep, id: string | null, ours: boolean) {
    const c = champ(id);
    const on = sameStep(active, step);
    const lane = tab.lanes[step.side][step.i];
    const pid = tab.players[step.side][step.i];
    return (
      <div key={`pick-${step.i}`} className="flex overflow-hidden rounded-md border-2 bg-raised" style={{ borderColor: on ? SIDE_COLOR[step.side] : "var(--line)" }}>
        <button type="button" onClick={() => chooseStep(step)} aria-pressed={on} title={on ? "Case en cours" : "Choisir cette case"} className="h-12 w-12 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {c ? <img src={c.icon} alt={c.name} className="h-12 w-12" /> : <span className="block h-12 w-12" />}
        </button>
        <div className="min-w-0 flex-1 px-2 py-1">
          <button type="button" onClick={() => chooseStep(step)} className={`block w-full truncate text-left text-sm ${c ? "font-medium" : "text-gray-500"}`}>
            {c?.name ?? (id || `Pick ${step.i + 1}`)}
          </button>
          <div className="flex gap-1">
            <select
              className="min-w-0 flex-1 rounded-xs border border-line bg-sunken px-1 text-[11px] text-gray-300"
              aria-label="Lane"
              value={lane ?? ""}
              onChange={(e) => setPer("lanes", step.side, step.i, (e.target.value || null) as Lane | null)}
            >
              <option value="">Lane</option>
              {LANES.map((l) => (
                <option key={l} value={l}>
                  {LANE_LABELS[l]}
                </option>
              ))}
            </select>
            {ours && roster && roster.length > 0 && (
              <select
                className="min-w-0 flex-1 rounded-xs border border-line bg-sunken px-1 text-[11px] text-gray-300"
                aria-label="Joueur"
                value={pid ?? ""}
                onChange={(e) => setPer("players", step.side, step.i, e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Joueur</option>
                {roster.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* onglets du carnet */}
      <div className="card space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {book.tabs.map((t, i) => (
            <button
              key={i}
              type="button"
              onClick={() => (setTabIndex(i), setTarget(null))}
              className={`rounded-md border px-3 py-1.5 text-sm transition ${i === index ? "border-accent bg-accent/15 font-semibold text-foreground" : "border-line text-gray-400 hover:text-foreground"}`}
            >
              {t.name}
              {t.played && <span className="ml-1.5 rounded-xs bg-ok/20 px-1 text-[10px] font-semibold uppercase text-ok">jouée</span>}
            </button>
          ))}
          <button type="button" className="btn-ghost py-1" onClick={addScenario} disabled={book.tabs.length >= MAX_DRAFT_TABS} title="Une autre draft possible pour la même game">
            <Copy className="h-4 w-4" aria-hidden /> Scénario
          </button>
          <button type="button" className="btn-ghost py-1" onClick={addGame} disabled={book.tabs.length >= MAX_DRAFT_TABS} title="La game suivante de la série">
            <Plus className="h-4 w-4" aria-hidden /> Game suivante
          </button>
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm text-gray-300" title="Les champions pris dans les drafts jouées des games précédentes sont bloqués">
            <input type="checkbox" className="accent-[var(--accent)]" checked={book.fearless} onChange={(e) => commit({ ...book, fearless: e.target.checked })} />
            Fearless
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 text-sm">
          <input className="input w-48 py-1" value={tab.name} maxLength={30} aria-label="Nom de la draft" onChange={(e) => setTab({ ...tab, name: e.target.value }, false)} />
          <select className="input w-auto py-1" aria-label="Game de la série" value={tab.game} onChange={(e) => setTab({ ...tab, game: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5].map((g) => (
              <option key={g} value={g}>
                Game {g}
              </option>
            ))}
          </select>
          <select
            className="input w-auto py-1"
            aria-label="Notre côté"
            value={tab.us ?? ""}
            onChange={(e) => setTab({ ...tab, us: (e.target.value || null) as DraftSide | null })}
          >
            <option value="">Notre côté : ?</option>
            <option value="blue">Nous en bleu</option>
            <option value="red">Nous en rouge</option>
          </select>
          <label className="flex cursor-pointer items-center gap-2 text-gray-300" title="La draft vraiment jouée de cette game (en fearless, ses picks sont bloqués ensuite)">
            <input type="checkbox" className="accent-[var(--accent)]" checked={tab.played} onChange={(e) => setTab({ ...tab, played: e.target.checked })} />
            Draft jouée
          </label>
          {book.tabs.length > 1 && (
            <button type="button" className="ml-auto text-xs text-gray-400 hover:text-danger" onClick={removeTab}>
              <Trash2 className="mr-1 inline h-3.5 w-3.5" aria-hidden />
              Supprimer cet onglet
            </button>
          )}
        </div>
        {book.fearless && locked.size > 0 && (
          <p className="text-xs text-gray-400">
            <Lock className="mr-1 inline h-3 w-3" aria-hidden />
            {locked.size} champion{locked.size > 1 ? "s" : ""} bloqué{locked.size > 1 ? "s" : ""} par les games jouées avant la game {tab.game}.
          </p>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)_15rem]">
        {column("blue")}

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {editing ? (
              <span>
                Pool de <span className="font-semibold">{editing.name}</span> : clique sur les champions
              </span>
            ) : active ? (
              <span>
                <span className="font-semibold" style={{ color: SIDE_COLOR[active.side] }}>
                  {active.side === "blue" ? tab.blueName : tab.redName}
                </span>{" "}
                {active.kind === "bans" ? "bannit" : "choisit"} <span className="text-gray-500">({stepNumber}/20)</span>
                {activePlayer && <span className="text-gray-400"> · pour {activePlayer.name}</span>}
              </span>
            ) : (
              <span className="text-gray-400">Draft terminée</span>
            )}
            {!editing && target && tab[target.kind][target.side][target.i] && (
              <button type="button" className="text-xs text-danger hover:underline" onClick={() => (setSlot(target, null), setTarget(null))}>
                Vider cette case
              </button>
            )}
            <div className="ml-auto flex gap-1.5">
              <button
                type="button"
                className="btn-ghost py-1"
                disabled={!history.length}
                onClick={() => {
                  onChange(history.at(-1)!);
                  setHistory((h) => h.slice(0, -1));
                }}
              >
                <Undo2 className="h-4 w-4" aria-hidden /> Annuler
              </button>
              <button
                type="button"
                className="btn-ghost py-1"
                onClick={() =>
                  confirm("Recommencer cette draft ?") &&
                  (setTab({ ...emptyDraft(tab.blueName, tab.redName, { us: tab.us, game: tab.game, name: tab.name }), notes: tab.notes }), setTarget(null))
                }
              >
                <RotateCcw className="h-4 w-4" aria-hidden /> Recommencer
              </button>
              <button type="button" className="btn-ghost py-1" onClick={summary}>
                <ClipboardCopy className="h-4 w-4" aria-hidden /> Copier
              </button>
            </div>
          </div>

          {editing && poolEdit && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-line bg-sunken p-2 text-xs">
              {([1, 2, 3] as PoolTier[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPoolEdit({ ...poolEdit, tier: t })}
                  className="rounded-md border px-2 py-1 font-semibold"
                  style={poolEdit.tier === t ? { borderColor: TIER_COLOR[t], color: "var(--foreground)" } : { borderColor: "var(--line)", color: "var(--muted)" }}
                >
                  {POOL_TIERS[t]}
                </button>
              ))}
              <span className="text-gray-500">Un clic ajoute, un second clic retire.</span>
              <button type="button" className="btn-primary ml-auto py-1" onClick={() => setPoolEdit(null)}>
                Terminé
              </button>
            </div>
          )}

          <div className="flex gap-1.5">
            <input className="input py-1.5" placeholder="Chercher un champion" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <select className="input w-auto py-1.5" aria-label="Rôle" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">Tous</option>
              {roles.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </div>
          {!champions && <p className="text-sm text-gray-500">Chargement des champions…</p>}
          <div className="grid max-h-[60vh] grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-1 overflow-y-auto pr-1">
            {shown.map((c) => {
              const isLocked = locked.has(c.id);
              const taken = used.has(c.id);
              const tier = poolMap.get(c.id);
              const disabled = !editing && (taken || isLocked || !active);
              return (
                <button
                  key={c.id}
                  type="button"
                  title={isLocked ? `${c.name} : déjà joué (fearless)` : tier ? `${c.name} · ${POOL_TIERS[tier]}` : c.name}
                  disabled={disabled}
                  onClick={() => pick(c.id)}
                  className="group relative overflow-hidden rounded-md border-2 disabled:opacity-25"
                  style={{ borderColor: tier ? TIER_COLOR[tier] : "var(--line)" }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.icon} alt={c.name} loading="lazy" className="aspect-square w-full" />
                  {isLocked && <Lock className="absolute right-0.5 top-0.5 h-3 w-3 text-white" aria-hidden />}
                  <span className="absolute inset-x-0 bottom-0 truncate bg-black/70 px-0.5 text-[9px]">{c.name}</span>
                </button>
              );
            })}
          </div>
          <div>
            <label className="label" htmlFor="draft-notes">
              Notes
            </label>
            <textarea
              id="draft-notes"
              className="input min-h-20"
              placeholder="Plan de la draft, priorités, conditions de victoire"
              value={tab.notes}
              maxLength={2000}
              onChange={(e) => setTab({ ...tab, notes: e.target.value }, false)}
            />
          </div>
        </div>

        {column("red")}
      </div>

      {/* pools des joueurs de l'équipe */}
      <section className="card space-y-3 p-4">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="font-display text-[15px]">Pools des joueurs</h2>
          <span className="flex gap-3 text-xs text-gray-400">
            {([1, 2, 3] as PoolTier[]).map((t) => (
              <span key={t} className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-xs" style={{ background: TIER_COLOR[t] }} />
                {POOL_TIERS[t]}
              </span>
            ))}
          </span>
        </div>
        {roster === null ? (
          <p className="text-sm text-gray-500">Chargement…</p>
        ) : roster.length === 0 ? (
          <p className="text-sm text-gray-500">Relie ce tableau à une équipe LoL pour préparer les pools de ses joueurs et les assigner aux picks.</p>
        ) : (
          <ul className="divide-y divide-line">
            {roster.map((p) => {
              const on = poolEdit?.playerId === p.id;
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="w-32 shrink-0 truncate text-sm font-semibold">
                    {p.name}
                    {p.sub && <span className="ml-1 text-[10px] font-bold text-violet">SUB</span>}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-wrap gap-1">
                    {p.pool.length === 0 && <span className="text-xs text-gray-500">Pas encore de pool</span>}
                    {[...p.pool]
                      .sort((a, b) => a.t - b.t)
                      .map((e) => {
                        const c = champ(e.c);
                        return (
                          <button
                            key={e.c}
                            type="button"
                            onClick={() => pick(e.c)}
                            title={`${c?.name ?? e.c} · ${POOL_TIERS[e.t]}`}
                            className="h-8 w-8 overflow-hidden rounded-xs border-2"
                            style={{ borderColor: TIER_COLOR[e.t] }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {c && <img src={c.icon} alt={c.name} className="h-full w-full" />}
                          </button>
                        );
                      })}
                  </span>
                  <button type="button" className="btn-ghost py-1" onClick={() => setPoolEdit(on ? null : { playerId: p.id, tier: 1 })}>
                    {on ? "Terminé" : "Modifier"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
