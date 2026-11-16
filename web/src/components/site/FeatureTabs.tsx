"use client";

import { useId, useState } from "react";

export type FeatureTab = { id: string; label: string; title: string; text: string; points: string[]; visual: React.ReactNode };

/**
 * Les fonctionnalités de l'accueil rangées en onglets : un sujet à la fois, avec ses détails et sa capture.
 * Tous les panneaux sont dans la page (lisibles par les moteurs de recherche), seul l'onglet choisi est affiché.
 */
export default function FeatureTabs({ tabs }: { tabs: FeatureTab[] }) {
  const [active, setActive] = useState(tabs[0].id);
  const base = useId();
  const select = (i: number) => {
    const t = tabs[(i + tabs.length) % tabs.length];
    setActive(t.id);
    document.getElementById(`${base}-tab-${t.id}`)?.focus();
  };
  return (
    <div>
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div role="tablist" aria-label="Fonctionnalités" className="flex min-w-max gap-1 border-b border-line">
          {tabs.map((t, i) => (
            <button
              key={t.id}
              id={`${base}-tab-${t.id}`}
              role="tab"
              type="button"
              aria-selected={active === t.id}
              aria-controls={`${base}-panel-${t.id}`}
              tabIndex={active === t.id ? 0 : -1}
              onClick={() => setActive(t.id)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") select(i + 1);
                if (e.key === "ArrowLeft") select(i - 1);
              }}
              className={`-mb-px border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors ${
                active === t.id ? "border-accent text-foreground" : "border-transparent text-gray-400 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {tabs.map((t) => (
        <div
          key={t.id}
          id={`${base}-panel-${t.id}`}
          role="tabpanel"
          aria-labelledby={`${base}-tab-${t.id}`}
          hidden={active !== t.id}
          className="grid items-center gap-8 pt-8 lg:grid-cols-2 lg:gap-14"
        >
          <div>
            <h3 className="font-display text-2xl font-semibold tracking-tight">{t.title}</h3>
            <p className="mt-3 text-gray-400">{t.text}</p>
            <ul className="mt-5 space-y-2.5 text-sm">
              {t.points.map((p) => (
                <li key={p} className="flex gap-3 text-gray-300">
                  <span className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-[1px] bg-accent" aria-hidden />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>{t.visual}</div>
        </div>
      ))}
    </div>
  );
}
