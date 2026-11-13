"use client";

import { useState } from "react";
import type { EventDetails, FieldDef } from "@/lib/games";

/** Les champs du jeu et du type d'événement, générés depuis lib/games.ts */
export default function GameFields({
  fields,
  value,
  onChange,
  accent,
}: {
  fields: FieldDef[];
  value: EventDetails;
  onChange: (next: EventDetails) => void;
  accent: string;
}) {
  const set = (key: string, v: string | string[] | boolean | undefined) => {
    const next = { ...value };
    if (v === undefined || v === "" || v === false || (Array.isArray(v) && !v.length)) delete next[key];
    else next[key] = v;
    onChange(next);
  };

  if (!fields.length) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map((f) => {
        const v = value[f.key];
        const wide = f.kind === "multiselect" || f.kind === "url" || (f.kind === "select" && (f.options?.length ?? 0) > 4);
        return (
          <div key={f.key} className={wide ? "sm:col-span-2" : ""}>
            {f.kind === "toggle" ? (
              <label className="flex h-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-line bg-raised px-3 py-2 text-sm">
                {f.label}
                <button
                  type="button"
                  role="switch"
                  aria-checked={v === true}
                  onClick={() => set(f.key, v !== true)}
                  className="relative h-5 w-9 shrink-0 rounded-full transition"
                  style={{ background: v === true ? accent : "var(--line-strong)" }}
                >
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${v === true ? "left-[18px]" : "left-0.5"}`} />
                </button>
              </label>
            ) : (
              <>
                <span className="label">{f.label}</span>
                <FieldInput field={f} value={v} onChange={(x) => set(f.key, x)} accent={accent} />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function FieldInput({
  field: f,
  value: v,
  onChange,
  accent,
}: {
  field: FieldDef;
  value: EventDetails[string] | undefined;
  onChange: (v: string | string[] | undefined) => void;
  accent: string;
}) {
  const [reveal, setReveal] = useState(false);
  const chip = (on: boolean) => ({
    className: `rounded-lg border px-2.5 py-1.5 text-sm transition ${on ? "font-semibold" : "border-line text-gray-400 hover:text-white"}`,
    style: on ? { borderColor: accent, background: `color-mix(in oklab, ${accent} 15%, var(--surface))`, color: "white" } : undefined,
  });

  switch (f.kind) {
    case "select":
      // peu d'options : des boutons, sinon une liste
      return f.options!.length <= 4 ? (
        <div className="flex flex-wrap gap-1.5">
          {f.options!.map((o) => (
            <button key={o} type="button" onClick={() => onChange(v === o ? undefined : o)} aria-pressed={v === o} {...chip(v === o)}>
              {o}
            </button>
          ))}
        </div>
      ) : (
        <select className="input" value={typeof v === "string" ? v : ""} onChange={(e) => onChange(e.target.value || undefined)}>
          <option value="">—</option>
          {f.options!.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      );
    case "multiselect": {
      const picked = Array.isArray(v) ? v : [];
      return (
        <div className="flex flex-wrap gap-1.5">
          {f.options!.map((o) => {
            const on = picked.includes(o);
            return (
              <button
                key={o}
                type="button"
                aria-pressed={on}
                onClick={() => onChange(on ? picked.filter((p) => p !== o) : [...picked, o])}
                {...chip(on)}
              >
                {o}
              </button>
            );
          })}
        </div>
      );
    }
    case "secret":
      return (
        <div className="relative">
          <input
            className="input pr-16"
            type={reveal ? "text" : "password"}
            autoComplete="off"
            value={typeof v === "string" ? v : ""}
            onChange={(e) => onChange(e.target.value)}
          />
          <button type="button" onClick={() => setReveal(!reveal)} className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-white">
            {reveal ? "Masquer" : "Afficher"}
          </button>
        </div>
      );
    default:
      return (
        <input
          className="input"
          type={f.kind === "url" ? "url" : f.kind === "time" ? "time" : "text"}
          placeholder={f.placeholder}
          value={typeof v === "string" ? v : ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}
