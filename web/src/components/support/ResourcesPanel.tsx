"use client";

import { ChevronDown, ClipboardCopy, FileText, Medal, Search, Swords, Wrench, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/Toast";
import { GAMES } from "@/lib/games";
import { RESOURCE_SECTIONS, TEMPLATES } from "@/lib/resources";
import { normalize } from "@/lib/text";

/** Règlements, protocoles, guides serveur et modèles de contestation, filtrables par mot et par jeu */
export default function ResourcesPanel() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [game, setGame] = useState("");
  const terms = normalize(q).split(/\s+/).filter(Boolean);
  const match = (...texts: string[]) => terms.every((t) => normalize(texts.join(" ")).includes(t));

  const sections = RESOURCE_SECTIONS.map((s) => ({
    ...s,
    items: s.items.filter((r) => (!game || !r.games || r.games.includes(game)) && match(r.title, r.body, s.title)),
  })).filter((s) => s.items.length);
  const templates = TEMPLATES.filter((t) => match(t.title, t.body, "modèle contestation"));

  async function copy(text: string, title: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast(`Modèle « ${title} » copié`);
    } catch {
      toast("Impossible de copier : sélectionne le texte à la main", "error");
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden />
          <input className="input pl-8" placeholder="Retard, pause, check-in, cfg" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Chercher dans les guides" />
        </div>
        <select className="input w-auto" value={game} onChange={(e) => setGame(e.target.value)} aria-label="Jeu">
          <option value="">Tous les jeux</option>
          {GAMES.filter((g) => g.id !== "global").map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-6">
        {sections.map((s) => (
          <section key={s.id}>
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              <SectionIcon id={s.id} /> {s.title}
            </h3>
            <div className="divide-y divide-line rounded-lg border border-line">
              {s.items.map((r) => (
                <details key={r.id} className="group px-4 py-3" open={terms.length > 0}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                    {r.title}
                    <ChevronDown className="h-4 w-4 shrink-0 text-gray-500 transition group-open:rotate-180" aria-hidden />
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-gray-400">{r.body}</p>
                </details>
              ))}
            </div>
          </section>
        ))}

        {templates.length > 0 && (
          <section>
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              <FileText className="h-4 w-4 text-accent" aria-hidden /> Modèles à copier
            </h3>
            <div className="divide-y divide-line rounded-lg border border-line">
              {templates.map((t) => (
                <details key={t.id} className="group px-4 py-3">
                  <summary className="flex cursor-pointer list-none items-center gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                    <span className="flex-1">{t.title}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        copy(t.body, t.title);
                      }}
                      className="flex items-center gap-1 rounded-md border border-line px-2 py-1 text-xs text-gray-300 hover:border-accent/60 hover:text-accent"
                    >
                      <ClipboardCopy className="h-3.5 w-3.5" aria-hidden /> Copier
                    </button>
                    <ChevronDown className="h-4 w-4 shrink-0 text-gray-500 transition group-open:rotate-180" aria-hidden />
                  </summary>
                  <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-raised p-3 font-sans text-xs leading-relaxed text-gray-400">{t.body}</pre>
                </details>
              ))}
            </div>
          </section>
        )}

        {!sections.length && !templates.length && <p className="py-8 text-center text-sm text-gray-500">Rien ne correspond à « {q} ».</p>}
      </div>
    </div>
  );
}

const SECTION_ICON: Record<string, LucideIcon> = { scrim: Swords, tournoi: Medal, serveurs: Wrench };

function SectionIcon({ id }: { id: string }) {
  const Icon = SECTION_ICON[id] ?? FileText;
  return <Icon className="h-4 w-4 text-accent" aria-hidden />;
}
