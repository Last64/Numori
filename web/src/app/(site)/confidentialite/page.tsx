import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/site/blocks";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Confidentialité · Numori",
  description: "Les données que Numori enregistre, qui en est responsable, où elles sont stockées et à qui elles sont envoyées.",
};

/*
 * Décrit ce que fait le code (web/src/lib/db.ts, lib/push.ts, lib/importers, lib/ai, bot/) :
 * à mettre à jour si une nouvelle donnée ou un nouveau service tiers est ajouté.
 */
const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: "Qui est responsable",
    body: (
      <>
        <p>
          Numori est un service en ligne édité par {LEGAL.editor} (voir les <Link href="/mentions-legales" className="text-accent underline">mentions légales</Link>). Deux cas :
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <strong className="text-gray-200">Les comptes</strong> (staff et propriétaires des espaces) : l&apos;éditeur de Numori est responsable de ces
            données.
          </li>
          <li>
            <strong className="text-gray-200">Les données d&apos;un club</strong> (équipes, joueurs, planning, dispos, stats) : le club qui les saisit en est
            responsable ; Numori les héberge et les traite pour son compte, seulement pour faire fonctionner le service.
          </li>
        </ul>
        <p className="mt-2">Contact pour toute question ou demande : {LEGAL.contact}.</p>
      </>
    ),
  },
  {
    title: "Ce qui est enregistré",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>Les comptes : nom, adresse e-mail, rôle, identifiant Google ou Discord s&apos;ils servent à se connecter, mot de passe chiffré s&apos;il y en a un.</li>
        <li>Les équipes : nom, jeu, couleur, salon et webhook Discord.</li>
        <li>Les joueurs : pseudo, rôle, remplaçant ou non, identifiant Discord et Riot ID s&apos;ils sont renseignés.</li>
        <li>Le planning : événements, adversaires, lieux, notes, options de jeu.</li>
        <li>Les disponibilités : réponses aux événements, créneaux de la semaine, présence notée après coup.</li>
        <li>Les résultats et statistiques des matchs, les tableaux de strat, les tournois et les tickets de support.</li>
        <li>Les abonnements aux notifications des joueurs qui les activent (adresse technique fournie par leur navigateur).</li>
      </ul>
    ),
  },
  {
    title: "Où c'est stocké",
    body: (
      <p>
        Sur un serveur loué chez {LEGAL.host.name}, en Europe, dans une base séparée par espace de club : un club ne voit jamais les
        données d&apos;un autre. Une sauvegarde est faite chaque jour et gardée 14 jours ; une copie est aussi conservée par
        l&apos;éditeur, 30 jours.
      </p>
    ),
  },
  {
    title: "À qui c'est envoyé",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong className="text-gray-200">Google et Discord</strong> : seulement pour se connecter, si on choisit ce moyen. Numori reçoit le nom,
          l&apos;adresse e-mail et l&apos;identifiant du compte.
        </li>
        <li>
          <strong className="text-gray-200">Discord</strong> : les rappels postés par le bot dans le salon de l&apos;équipe, avec les pseudos et les
          mentions des joueurs convoqués.
        </li>
        <li>
          <strong className="text-gray-200">Services de notification du navigateur</strong> (Google, Apple, Mozilla) : le texte des convocations et
          rappels, pour les joueurs qui ont activé les notifications.
        </li>
        <li>
          <strong className="text-gray-200">HenrikDev</strong> (API non officielle Valorant) : les Riot ID des joueurs, pour importer les stats des
          matchs Valorant.
        </li>
        <li>
          <strong className="text-gray-200">valorant-api.com, Riot (Data Dragon), GitHub</strong> : le site y télécharge les images des maps,
          agents et champions. Aucune donnée personnelle n&apos;est envoyée.
        </li>
      </ul>
    ),
  },
  {
    title: "Cookies",
    body: (
      <p>
        Un cookie pour rester connecté, et un cookie temporaire (10 minutes) pendant une connexion avec Google ou Discord. Pas de
        publicité, pas de mesure d&apos;audience, pas de pistage. Les joueurs n&apos;ont pas de compte : leur lien perso contient un jeton
        signé qui ne donne accès qu&apos;à leurs propres réponses, et le téléphone le garde pour rouvrir l&apos;appli.
      </p>
    ),
  },
  {
    title: "Durée et suppression",
    body: (
      <p>
        Les données d&apos;un club restent tant que le club les garde. Supprimer un joueur sur la page Équipes efface son profil, ses
        disponibilités et ses notifications ; supprimer une équipe efface aussi ses joueurs et ses événements. Pour supprimer un
        compte ou tout un espace, ou pour voir, corriger ou exporter ses données, il suffit d&apos;écrire à {LEGAL.contact} : la
        demande est traitée sous un mois. Un joueur peut aussi s&apos;adresser à son club. En cas de désaccord, il est possible de
        saisir la CNIL (cnil.fr).
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <>
      <PageHeader title="Confidentialité" intro="Ce que Numori enregistre, qui en est responsable, où c'est stocké et à qui c'est envoyé." />
      <section className="mx-auto mt-10 max-w-6xl space-y-8 px-4 pb-16 sm:px-6 [&>*]:max-w-3xl">
        {SECTIONS.map((s) => (
          <div key={s.title}>
            <h2 className="font-semibold">{s.title}</h2>
            <div className="mt-2 text-sm leading-relaxed text-gray-400">{s.body}</div>
          </div>
        ))}
        <p className="text-xs text-subtle">Mise à jour : {LEGAL.updated}</p>
      </section>
    </>
  );
}
