"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { OnboardingProgress as Progress } from "@/lib/onboarding";
import { ONBOARDING_HIDDEN_COOKIE } from "@/lib/onboardingCookie";

const STEPS: { key: keyof Progress; title: string; text: string; href: string }[] = [
  { key: "team", title: "Crée ta première équipe", text: "Nom, jeu et couleur.", href: "/equipes?nouvelle=1" },
  { key: "players", title: "Ajoute les joueurs", text: "Le roster de l'équipe, titulaires et remplaçants.", href: "/equipes" },
  { key: "bot", title: "Ajoute le bot à ton serveur Discord", text: "Dans la partie Discord de l'équipe.", href: "/equipes" },
  { key: "channel", title: "Choisis le salon des rappels", text: "Le bot y enverra un ping aux joueurs convoqués.", href: "/equipes" },
  { key: "discord", title: "Envoie leur lien perso aux joueurs", text: "Ils y relient leur Discord et donnent leurs dispos.", href: "/equipes" },
  { key: "event", title: "Planifie un premier événement", text: "Un scrim, un match ou un entraînement.", href: "/planning" },
];
const HIDE_KEY = "numori_onboarding_hidden";

/** « Masquer » vaut un an, et le serveur le lit pour ne plus envoyer la liste */
function rememberHidden() {
  document.cookie = `${ONBOARDING_HIDDEN_COOKIE}=1; Max-Age=31536000; Path=/; SameSite=Lax`;
}

/**
 * « Pour bien démarrer » : les étapes de mise en route d'un nouvel espace, cochées au fur et à mesure.
 * `initial` est calculé par le serveur avec la page (null : masquée ou rien à montrer).
 */
export default function Onboarding({ initial }: { initial: Progress | null }) {
  const progress = initial;
  const [hidden, setHidden] = useState(false);
  // ancien réglage gardé dans le navigateur : passé au cookie, la liste ne revient plus à la visite suivante
  useEffect(() => {
    try {
      if (localStorage.getItem(HIDE_KEY) === "1") {
        rememberHidden();
        localStorage.removeItem(HIDE_KEY);
      }
    } catch {}
  }, []);
  if (hidden || !progress) return null;
  const done = STEPS.filter((s) => progress[s.key]).length;
  if (done === STEPS.length) return null;
  const next = STEPS.find((s) => !progress[s.key]);
  return (
    <section className="card p-4" aria-label="Pour bien démarrer">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-semibold">Pour bien démarrer</h2>
        <span className="font-mono text-xs text-muted">
          {done}/{STEPS.length}
        </span>
        <div className="h-1.5 min-w-24 flex-1 overflow-hidden rounded-full bg-raised">
          <div className="h-full bg-accent" style={{ width: `${(done / STEPS.length) * 100}%` }} />
        </div>
        <button
          className="text-xs text-muted hover:text-foreground"
          onClick={() => {
            try {
              rememberHidden();
            } catch {}
            setHidden(true);
          }}
        >
          Masquer
        </button>
      </div>
      <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {STEPS.map((s, i) => {
          const ok = progress[s.key];
          const current = s === next;
          return (
            <li key={s.key}>
              <Link
                href={s.href}
                className={`flex h-full gap-3 rounded-md border p-3 text-sm transition-colors ${current ? "border-accent bg-raised" : "border-line bg-sunken hover:border-line-strong"}`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] ${ok ? "border-transparent bg-[#4f9e72] text-white" : "border-line-strong text-muted"}`}
                >
                  {ok ? <Check className="h-3 w-3" aria-hidden /> : i + 1}
                </span>
                <span>
                  <span className={`block font-medium ${ok ? "text-muted line-through" : "text-foreground"}`}>{s.title}</span>
                  <span className="block text-xs text-muted">{s.text}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
