import { EVENT_TYPES } from "@/lib/constants";
import { EventTypeIcon } from "@/components/icons";
import type { Metadata } from "next";
import { CtaBand, PageHeader, SectionTitle } from "@/components/site/blocks";
import { EVENT_TYPE_INFO } from "@/lib/labels";

export const metadata: Metadata = {
  title: "Fonctionnalités · Numori",
  description: "Planning jour, semaine et mois, plusieurs équipes, dispos des joueurs, stats des matchs et tableaux de strat.",
};

const FEATURES = [
  { title: "Vues jour, semaine, mois", text: "Clique sur un jour pour ajouter un événement, sur un événement pour le modifier." },
  { title: "Plusieurs équipes", text: "Chaque équipe a son jeu et sa couleur. Tu peux masquer celles que tu ne veux pas voir." },
  { title: "Dispos des joueurs", text: "Présent, peut-être, absent ou remplaçant. Chaque joueur répond sur sa page perso du site, sans compte." },
  { title: "Rappels", text: "Le bot poste un message dans le salon de l'équipe une heure avant chaque événement." },
  { title: "Stats des matchs", text: "Score, maps et stats par joueur. Pour Valorant, les stats sont importées après le match." },
  { title: "Recherche", text: "Ctrl K ou / pour retrouver un scrim, un adversaire, une note ou un joueur." },
];

const STEPS = [
  { title: "Crée tes équipes", text: "Nom, jeu, couleur, puis les joueurs et le staff avec leur rôle." },
  { title: "Remplis le planning", text: "Type, horaire, adversaire, lieu ou lien, et tes notes." },
  { title: "Relie le bot", text: "Ajoute le bot à ton serveur et colle l'identifiant du salon de l'équipe. Les joueurs reçoivent un ping avant chaque événement." },
];

export default function FeaturesPage() {
  return (
    <>
      <PageHeader
        title="Fonctionnalités"
        intro="Ce que fait le site, pour un manager qui gère plusieurs équipes sur un même serveur Discord."
      />

      <section className="mx-auto mt-10 grid max-w-6xl gap-x-10 gap-y-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title}>
            <h2 className="font-semibold">{f.title}</h2>
            <p className="mt-1 text-sm text-gray-400">{f.text}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        <SectionTitle title="Types d'événements" />
        <div className="mt-5 flex flex-wrap gap-2">
          {EVENT_TYPES.map((type) => {
            const t = EVENT_TYPE_INFO[type];
            return (
              <span key={type} className="flex items-center gap-2 rounded-md border border-line px-3 py-1.5 text-sm text-gray-300">
                <EventTypeIcon type={type} className="h-4 w-4" /> {t.label}
              </span>
            );
          })}
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        <SectionTitle title="Mise en route" />
        <ol className="mt-5 space-y-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-4 text-sm">
              <span className="w-5 shrink-0 text-gray-500">{i + 1}.</span>
              <span>
                <span className="font-medium">{s.title}.</span> <span className="text-gray-400">{s.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <CtaBand />
    </>
  );
}
