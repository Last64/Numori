import type { Metadata } from "next";
import { PageHeader } from "@/components/site/blocks";

export const metadata: Metadata = {
  title: "Confidentialité · Numori",
  description: "Les données que Numori enregistre, où elles sont stockées et à qui elles sont envoyées.",
};

/*
 * Décrit ce que fait le code (web/src/lib/db.ts, lib/importers, lib/ai, bot/) :
 * à mettre à jour si une nouvelle donnée ou un nouveau service tiers est ajouté.
 */
const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: "Qui est responsable",
    body: (
      <p>
        Numori s&apos;installe sur la machine d&apos;un club ou d&apos;un manager. Le responsable des données est la personne ou
        la structure qui fait tourner le site : c&apos;est à elle qu&apos;il faut s&apos;adresser pour toute question ou demande.
      </p>
    ),
  },
  {
    title: "Ce qui est enregistré",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>Les équipes : nom, jeu, couleur, salon et webhook Discord.</li>
        <li>Les joueurs et le staff : pseudo, rôle, remplaçant ou non, identifiant Discord et Riot ID s&apos;ils sont renseignés.</li>
        <li>Le planning : événements, adversaires, lieux, notes, options de jeu et Strat Hub.</li>
        <li>Les disponibilités : réponses aux événements, créneaux de la semaine, présence réelle notée après coup.</li>
        <li>Les résultats et statistiques des matchs, saisis, importés ou lus depuis une capture.</li>
        <li>Les tableaux de strat et les drafts, les tickets de support et leurs messages.</li>
      </ul>
    ),
  },
  {
    title: "Où c'est stocké",
    body: (
      <p>
        Dans une base SQLite sur la machine qui héberge le site. Rien n&apos;est stocké chez un prestataire de Numori : il n&apos;y en a pas.
      </p>
    ),
  },
  {
    title: "Ce qui sort de la machine",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong className="text-gray-200">Discord</strong> : les rappels et appels aux remplaçants postés par le bot ou par
          webhook, avec les pseudos et les mentions des joueurs concernés.
        </li>
        <li>
          <strong className="text-gray-200">HenrikDev</strong> (API non officielle Valorant) : les Riot ID des joueurs, pour importer les stats
          des matchs, si une clé est configurée.
        </li>
        <li>
          <strong className="text-gray-200">Anthropic</strong> : les captures de scoreboard envoyées pour être lues, et les pseudos de
          l&apos;équipe pour les reconnaître, seulement si la lecture des captures est activée.
        </li>
        <li>
          <strong className="text-gray-200">valorant-api.com, Riot (Data Dragon), GitHub</strong> : le site y télécharge les images des maps,
          agents et champions. Aucune donnée personnelle n&apos;est envoyée.
        </li>
      </ul>
    ),
  },
  {
    title: "Cookies et suivi",
    body: (
      <p>
        Un seul cookie, pour garder le manager connecté. Pas de publicité, pas de mesure d&apos;audience, pas de pistage. Les joueurs
        n&apos;ont pas de compte : leur lien perso contient un jeton signé, valable 30 jours, qui ne donne accès qu&apos;à leurs propres
        réponses.
      </p>
    ),
  },
  {
    title: "Durée et suppression",
    body: (
      <p>
        Les données restent tant que le manager les garde. Supprimer un joueur sur la page Équipes efface son profil et ses
        disponibilités ; ses chiffres restent dans les comptes-rendus de match, sans son nom. Supprimer une équipe efface aussi
        ses joueurs et ses événements. Un joueur peut demander au responsable de voir, corriger ou supprimer ses informations.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <>
      <PageHeader title="Confidentialité" intro="Ce que le site enregistre, où c'est stocké et à qui c'est envoyé." />
      <section className="mx-auto mt-10 max-w-6xl space-y-8 px-4 pb-16 sm:px-6 [&>*]:max-w-3xl">
        {SECTIONS.map((s) => (
          <div key={s.title}>
            <h2 className="font-semibold">{s.title}</h2>
            <div className="mt-2 text-sm leading-relaxed text-gray-400">{s.body}</div>
          </div>
        ))}
      </section>
    </>
  );
}
