"use client";

import { ClipboardCopy, RotateCcw, Undo2 } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/Toast";
import { DRAFT_STEPS, emptyDraft, nextDraftStep, type BoardUnit, type Draft, type DraftSide, type DraftStep } from "@/lib/boardModel";

const SIDE_COLOR: Record<DraftSide, string> = { blue: "#3b82f6", red: "#e05a62" };
const sameStep = (a: DraftStep | null, b: DraftStep | null) => !!a && !!b && a.side === b.side && a.kind === b.kind && a.i === b.i;

/** Draft LoL : bans et picks dans l'ordre des tournois, un clic sur un champion remplit la case en cours */
export default function DraftEditor({ draft, champions, onChange }: { draft: Draft; champions: BoardUnit[] | null; onChange: (d: Draft) => void }) {
  const toast = useToast();
  const [target, setTarget] = useState<DraftStep | null>(null);
  const [history, setHistory] = useState<Draft[]>([]);
  const [filter, setFilter] = useState("");
  const [role, setRole] = useState("");

  const next = nextDraftStep(draft);
  const active = target ?? next;
  const used = new Set([...draft.bans.blue, ...draft.bans.red, ...draft.picks.blue, ...draft.picks.red].filter(Boolean) as string[]);
  const champ = (id: string | null) => (id ? champions?.find((c) => c.id === id) : undefined);
  const roles = [...new Set((champions ?? []).map((c) => c.role).filter(Boolean))].sort();
  const shown = (champions ?? []).filter((c) => (!filter || c.name.toLowerCase().includes(filter.toLowerCase())) && (!role || c.role === role));
  const stepNumber = active ? DRAFT_STEPS.findIndex((s) => sameStep(s, active)) + 1 : 0;

  function commit(d: Draft) {
    setHistory((h) => [...h.slice(-39), draft]);
    onChange(d);
  }

  function setSlot(step: DraftStep, id: string | null) {
    const list = [...draft[step.kind][step.side]];
    list[step.i] = id;
    commit({ ...draft, [step.kind]: { ...draft[step.kind], [step.side]: list } });
  }

  function pick(id: string) {
    if (!active || used.has(id)) return;
    setSlot(active, id);
    setTarget(null);
    setFilter("");
  }

  function summary() {
    const names = (list: (string | null)[]) => list.map((c) => champ(c)?.name ?? c ?? "-").join(", ");
    const text = [
      `**${draft.blueName}** (bleu) : picks ${names(draft.picks.blue)} | bans ${names(draft.bans.blue)}`,
      `**${draft.redName}** (rouge) : picks ${names(draft.picks.red)} | bans ${names(draft.bans.red)}`,
      draft.notes && `\n${draft.notes}`,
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
    return (
      <div className="space-y-3">
        <input
          className="input py-1.5 font-semibold"
          style={{ borderColor: SIDE_COLOR[side] + "88" }}
          value={draft[name]}
          maxLength={40}
          aria-label={side === "blue" ? "Équipe côté bleu" : "Équipe côté rouge"}
          onChange={(e) => onChange({ ...draft, [name]: e.target.value })}
        />
        <div>
          <span className="label">Bans</span>
          <div className="grid grid-cols-5 gap-1">
            {draft.bans[side].map((c, i) => slot({ side, kind: "bans", i }, c, true))}
          </div>
        </div>
        <div>
          <span className="label">Picks</span>
          <div className="space-y-1">{draft.picks[side].map((c, i) => slot({ side, kind: "picks", i }, c, false))}</div>
        </div>
      </div>
    );
  }

  function slot(step: DraftStep, id: string | null, small: boolean) {
    const c = champ(id);
    const on = sameStep(active, step);
    const border = on ? SIDE_COLOR[step.side] : "var(--line)";
    return (
      <button
        key={`${step.kind}-${step.i}`}
        type="button"
        onClick={() => setTarget(sameStep(target, step) ? null : step)}
        aria-pressed={on}
        title={on ? "Case en cours" : "Choisir cette case"}
        className={small ? "aspect-square overflow-hidden rounded-md border-2 bg-raised" : "flex w-full items-center gap-2 overflow-hidden rounded-md border-2 bg-raised pr-2 text-left text-sm"}
        style={{ borderColor: border }}
      >
        {c ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.icon} alt={c.name} className={small ? "h-full w-full grayscale" : "h-11 w-11"} />
        ) : (
          <span className={small ? "" : "h-11 w-11 shrink-0"} />
        )}
        {!small && <span className={c ? "font-medium" : "text-gray-500"}>{c?.name ?? (id || `Pick ${step.i + 1}`)}</span>}
      </button>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)_14rem]">
      {column("blue")}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {active ? (
            <span>
              <span className="font-semibold" style={{ color: SIDE_COLOR[active.side] }}>
                {active.side === "blue" ? draft.blueName : draft.redName}
              </span>{" "}
              {active.kind === "bans" ? "bannit" : "choisit"} <span className="text-gray-500">({stepNumber}/20)</span>
            </span>
          ) : (
            <span className="text-gray-400">Draft terminée</span>
          )}
          {target && draft[target.kind][target.side][target.i] && (
            <button type="button" className="text-xs text-red-300 hover:underline" onClick={() => (setSlot(target, null), setTarget(null))}>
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
              onClick={() => confirm("Recommencer la draft ?") && (commit({ ...emptyDraft(draft.blueName, draft.redName), notes: draft.notes }), setTarget(null))}
            >
              <RotateCcw className="h-4 w-4" aria-hidden /> Recommencer
            </button>
            <button type="button" className="btn-ghost py-1" onClick={summary}>
              <ClipboardCopy className="h-4 w-4" aria-hidden /> Copier
            </button>
          </div>
        </div>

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
            const taken = used.has(c.id);
            return (
              <button
                key={c.id}
                type="button"
                title={c.name}
                disabled={taken || !active}
                onClick={() => pick(c.id)}
                className="group relative overflow-hidden rounded-md border border-line disabled:opacity-25"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.icon} alt={c.name} loading="lazy" className="aspect-square w-full" />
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
            value={draft.notes}
            maxLength={2000}
            onChange={(e) => onChange({ ...draft, notes: e.target.value })}
          />
        </div>
      </div>

      {column("red")}
    </div>
  );
}
