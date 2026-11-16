import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand, PageHeader } from "@/components/site/blocks";

export const metadata: Metadata = {
  title: "FAQ · Numori",
  description: "Comptes des joueurs, plusieurs jeux, stockage des données, fuseaux horaires : les questions avant de commencer.",
};

const FAQ = [
  {
    q: "Mes joueurs doivent-ils créer un compte ?",
    a: "Non. Le manager poste un lien d'équipe dans le salon Discord ; chaque joueur clique, choisit son pseudo et arrive sur sa page pour répondre aux événements et remplir ses créneaux. Un espace joueur avec Discord existe aussi, pour ceux qui jouent dans plusieurs équipes.",
  },
  {
    q: "Je gère plusieurs équipes sur plusieurs jeux, ça marche ?",
    a: "Oui. Chaque équipe a son jeu, sa couleur, ses joueurs et son salon Discord, et elles sont toutes sur le même planning.",
  },
  {
    q: "Où sont stockées les données ?",
    a: "Dans une base SQLite sur la machine qui fait tourner le site. Ce qui sort : les messages du bot sur ton serveur Discord, les pseudos Riot envoyés à HenrikDev pour importer les stats Valorant, et les captures de scoreboard si tu actives leur lecture.",
  },
  {
    q: "Et les fuseaux horaires ?",
    a: "Sur Discord, les heures s'affichent dans le fuseau de chaque membre.",
  },
  {
    q: "À quoi sert le bot Discord ?",
    a: "À envoyer un ping aux joueurs convoqués avant chaque événement, avec l'heure, l'adversaire et les maps. Tout le reste se fait sur le site.",
  },
  {
    q: "Le rappel arrive combien de temps avant ?",
    a: "Une heure avant par défaut. Tu peux changer ce délai avec REMINDER_MINUTES dans la configuration du bot.",
  },
  {
    q: "Comment retrouver un vieux scrim ?",
    a: "Avec la recherche du site (Ctrl K) : tape l'adversaire, un mot de tes notes ou le nom d'un joueur.",
  },
];

export default function FaqPage() {
  return (
    <>
      <PageHeader title="FAQ" intro="Les questions qu'on pose le plus souvent avant de commencer." />

      <section className="mx-auto mt-10 max-w-6xl space-y-3 px-4 sm:px-6 [&>*]:max-w-3xl">
        {FAQ.map((f, i) => (
          <details key={f.q} className="card group px-5 py-4 open:border-line-strong" open={i === 0}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
              {f.q}
              <span className="text-xl text-gray-500 transition group-open:rotate-45 group-open:text-accent">+</span>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-gray-400">{f.a}</p>
          </details>
        ))}
        <p className="pt-4 text-sm text-gray-500">
          Tu ne trouves pas ta réponse ? Regarde les{" "}
          <Link href="/fonctionnalites" className="text-accent hover:underline">
            fonctionnalités
          </Link>{" "}
          ou le{" "}
          <Link href="/bot-discord" className="text-accent hover:underline">
            bot Discord
          </Link>
          .
        </p>
      </section>

      <CtaBand />
    </>
  );
}
