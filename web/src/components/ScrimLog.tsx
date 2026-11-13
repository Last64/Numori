"use client";

import { X } from "lucide-react";
import { useState } from "react";
import StatsSheet from "@/components/StatsSheet";
import type { Player } from "@/lib/db";
import type { GameConfig } from "@/lib/games";
import { RESULT_TAGS, type ScrimResult } from "@/lib/models";

const OUTCOME = {
  W: { label: "Victoire", color: "#4f9e72" },
  L: { label: "Défaite", color: "#d0595f" },
  D: { label: "Nul", color: "#94a3b8" },
} as const;

export function ResultBadge({ result }: { result: ScrimResult }) {
  const o = OUTCOME[result.outcome];
  return (
    <span className="inline-flex items-center gap-1 rounded px-1.5 py-px text-[10px] font-bold" style={{ background: `color-mix(in oklab, ${o.color} 15%, var(--surface))`, color: o.color }}>
      {result.outcome} {result.scoreUs}-{result.scoreThem}
    </span>
  );
}

const empty = (): ScrimResult => ({ scoreUs: 0, scoreThem: 0, outcome: "D", maps: [], link: null, tags: [] });

/** Compte-rendu rapide : score, maps, résultat, lien, tags. Enregistré avec le reste du formulaire. */
export default function ScrimLog({
  game,
  plannedMaps,
  players,
  value,
  onChange,
  eventId,
}: {
  game: GameConfig;
  plannedMaps: string[];
  /** joueurs de l'équipe, pour la fiche de stats */
  players: Player[];
  eventId?: number;
  value: ScrimResult | null;
  onChange: (r: ScrimResult | null) => void;
}) {
  const [tag, setTag] = useState("");
  if (!value) {
    return (
      <button
        type="button"
        onClick={() => onChange({ ...empty(), maps: plannedMaps.map((map) => ({ map, us: 0, them: 0 })) })}
        className="w-full rounded-lg border border-dashed border-accent/50 bg-accent/[0.04] px-3 py-3 text-sm font-medium text-accent transition hover:bg-accent/10"
      >
        + Remplir le compte-rendu (score, maps, tags)
      </button>
    );
  }

  // le résultat suit le score tant qu'on ne le choisit pas à la main
  const update = (patch: Partial<ScrimResult>, autoOutcome = true) => {
    const next = { ...value, ...patch };
    if (autoOutcome && ("scoreUs" in patch || "scoreThem" in patch)) {
      next.outcome = next.scoreUs > next.scoreThem ? "W" : next.scoreUs < next.scoreThem ? "L" : "D";
    }
    onChange(next);
  };
  const num = (s: string) => Math.max(0, Math.min(999, Math.floor(Number(s)) || 0));
  const mapChoices = game.maps.filter((m) => !value.maps.some((x) => x.map === m));

  return (
    <div className="animate-slide space-y-3 rounded-lg border border-line bg-raised p-3">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <span className="label">Score (nous – eux)</span>
          <div className="flex items-center gap-1.5">
            <input className="input w-16 text-center" inputMode="numeric" value={value.scoreUs} onChange={(e) => update({ scoreUs: num(e.target.value) })} aria-label="Notre score" />
            <span className="text-gray-500">–</span>
            <input className="input w-16 text-center" inputMode="numeric" value={value.scoreThem} onChange={(e) => update({ scoreThem: num(e.target.value) })} aria-label="Leur score" />
          </div>
        </div>
        <div className="flex gap-1">
          {(Object.keys(OUTCOME) as (keyof typeof OUTCOME)[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => update({ outcome: k }, false)}
              className="rounded-lg border px-2.5 py-2 text-xs font-semibold transition"
              style={
                value.outcome === k
                  ? { borderColor: OUTCOME[k].color, background: `color-mix(in oklab, ${OUTCOME[k].color} 15%, var(--surface))`, color: OUTCOME[k].color }
                  : { borderColor: "var(--line)", color: "#9ca3af" }
              }
            >
              {OUTCOME[k].label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => onChange(null)} className="ml-auto text-xs text-gray-500 hover:text-red-400">
          Effacer
        </button>
      </div>

      <div>
        <span className="label">Maps / games jouées</span>
        <div className="space-y-1.5">
          {value.maps.map((m, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <input
                className="input flex-1"
                value={m.map}
                placeholder={game.maps.length ? "Map" : `Game ${i + 1}`}
                onChange={(e) => update({ maps: value.maps.map((x, j) => (j === i ? { ...x, map: e.target.value } : x)) }, false)}
              />
              {game.sides.length > 0 && (
                <select
                  className="input w-28 shrink-0 px-2"
                  value={m.side ?? ""}
                  aria-label="Side de départ"
                  title="Side de départ (ou côté de la game)"
                  onChange={(e) => update({ maps: value.maps.map((x, j) => (j === i ? { ...x, side: e.target.value || undefined } : x)) }, false)}
                >
                  <option value="">Side…</option>
                  {game.sides.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              )}
              <input className="input w-14 text-center" inputMode="numeric" value={m.us} aria-label="Rounds gagnés" onChange={(e) => update({ maps: value.maps.map((x, j) => (j === i ? { ...x, us: num(e.target.value) } : x)) }, false)} />
              <span className="text-gray-500">–</span>
              <input className="input w-14 text-center" inputMode="numeric" value={m.them} aria-label="Rounds perdus" onChange={(e) => update({ maps: value.maps.map((x, j) => (j === i ? { ...x, them: num(e.target.value) } : x)) }, false)} />
              <button type="button" className="px-1 text-gray-500 hover:text-red-400" aria-label="Retirer" onClick={() => update({ maps: value.maps.filter((_, j) => j !== i) }, false)}>
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {mapChoices.slice(0, 10).map((m) => (
            <button key={m} type="button" className="rounded-md border border-line px-2 py-1 text-xs text-gray-400 hover:text-white" onClick={() => update({ maps: [...value.maps, { map: m, us: 0, them: 0 }] }, false)}>
              + {m}
            </button>
          ))}
          {!game.maps.length && (
            <button type="button" className="rounded-md border border-line px-2 py-1 text-xs text-gray-400 hover:text-white" onClick={() => update({ maps: [...value.maps, { map: `Game ${value.maps.length + 1}`, us: 0, them: 0 }] }, false)}>
              + Game
            </button>
          )}
        </div>
      </div>

      <div>
        <span className="label">Stats des joueurs</span>
        <StatsSheet game={game} players={players} maps={value.maps} eventId={eventId} onChange={(maps) => update({ maps }, false)} />
      </div>

      <div>
        <span className="label">Lien tracker ou VOD</span>
        <input className="input" type="url" placeholder="https://…" value={value.link ?? ""} onChange={(e) => update({ link: e.target.value || null }, false)} />
      </div>

      <div>
        <span className="label">Tags de débrief</span>
        <div className="flex flex-wrap gap-1.5">
          {[...new Set([...RESULT_TAGS, ...value.tags])].map((t) => {
            const on = value.tags.includes(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => update({ tags: on ? value.tags.filter((x) => x !== t) : [...value.tags, t] }, false)}
                className={`rounded-md border px-2.5 py-1 text-xs transition ${on ? "border-violet bg-violet/20 text-white" : "border-line text-gray-400 hover:text-white"}`}
              >
                {t}
              </button>
            );
          })}
          <input
            className="w-28 rounded-md border border-line bg-transparent px-2.5 py-1 text-xs outline-none focus:border-violet"
            placeholder="+ autre tag"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && tag.trim()) {
                e.preventDefault();
                if (!value.tags.includes(tag.trim())) update({ tags: [...value.tags, tag.trim()] }, false);
                setTag("");
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}
