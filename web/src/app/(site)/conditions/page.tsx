import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/site/blocks";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Conditions d'utilisation · Numori",
  description: "Les règles d'utilisation de Numori : comptes, données du club, page Scrims, page publique, disponibilité et suppression.",
};

const link = "text-accent underline";

const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: "Le service",
    body: (
      <p>
        Numori aide les clubs et les équipes d&apos;esport à organiser leur semaine : planning, disponibilités des joueurs, convocations,
        rappels Discord, résultats, stats, strats, tournois et scrims entre clubs. Il est édité par {LEGAL.editor} (voir les{" "}
        <Link href="/mentions-legales" className={link}>
          mentions légales
        </Link>
        ). Il est gratuit pour le moment ; si des formules payantes arrivent, elles seront annoncées à l&apos;avance et rien ne sera
        facturé sans accord.
      </p>
    ),
  },
  {
    title: "Les comptes",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>Le staff se connecte avec Google, Discord ou une invitation. Chacun garde l&apos;accès à son compte pour lui.</li>
        <li>
          Le propriétaire d&apos;un espace décide qui y a accès, et peut retirer un accès à tout moment depuis la page Accès.
        </li>
        <li>Les joueurs n&apos;ont pas de compte : leur lien perso est personnel et ne doit pas être partagé.</li>
      </ul>
    ),
  },
  {
    title: "Les données du club",
    body: (
      <p>
        Le club reste propriétaire de ce qu&apos;il saisit et en est responsable : il n&apos;inscrit que des joueurs qui font partie de ses
        équipes, que des informations utiles, et obtient l&apos;accord des parents pour les joueurs mineurs quand il le faut. Le détail est
        sur la page{" "}
        <Link href="/confidentialite" className={link}>
          Confidentialité
        </Link>
        .
      </p>
    ),
  },
  {
    title: "Scrims et page publique",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Un créneau publié sur la page Scrims est visible par les autres clubs qui jouent au même jeu. Il doit correspondre à un vrai
          créneau, et le club répond aux demandes qu&apos;il reçoit.
        </li>
        <li>
          Le contact partagé avec un autre club ne sert qu&apos;à organiser le scrim. Pas de démarchage, pas de messages insultants.
        </li>
        <li>
          La page publique du club est visible par tout le monde. Le propriétaire choisit son adresse, qui ne doit pas imiter un autre
          club ni une marque.
        </li>
      </ul>
    ),
  },
  {
    title: "Ce qui est interdit",
    body: (
      <p>
        Utiliser Numori pour harceler, tricher, usurper l&apos;identité d&apos;un club ou d&apos;un joueur, publier des contenus illégaux, ou
        tenter d&apos;accéder aux données d&apos;un autre espace. En cas d&apos;abus, l&apos;éditeur peut retirer un créneau, désactiver une page
        publique ou suspendre un espace, après avoir prévenu le propriétaire sauf urgence.
      </p>
    ),
  },
  {
    title: "Disponibilité",
    body: (
      <p>
        Numori est fait avec soin et sauvegardé chaque jour, mais peut être interrompu (maintenance, panne de l&apos;hébergeur, de Discord ou
        de Google). L&apos;éditeur ne peut pas garantir un service sans interruption, ni être tenu responsable d&apos;un match manqué à cause
        d&apos;un rappel qui n&apos;est pas arrivé. Pense à exporter régulièrement les données du club depuis la page Accès.
      </p>
    ),
  },
  {
    title: "Arrêter d'utiliser Numori",
    body: (
      <p>
        Le propriétaire peut exporter puis supprimer son espace à tout moment depuis la page Accès ; un joueur peut effacer ses données
        depuis sa page perso. Si Numori devait fermer, les clubs seraient prévenus au moins un mois avant pour récupérer leurs données.
      </p>
    ),
  },
  {
    title: "Changements et contact",
    body: (
      <p>
        Ces conditions peuvent évoluer ; un changement important est annoncé dans l&apos;espace manager avant de s&apos;appliquer. Elles
        relèvent du droit français. Pour toute question : {LEGAL.contact}.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <>
      <PageHeader title="Conditions d'utilisation" intro="Les règles pour utiliser Numori, côté club comme côté joueur." />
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
