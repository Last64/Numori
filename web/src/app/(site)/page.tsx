import Image from "next/image";
import Link from "next/link";
import { CtaBand } from "@/components/site/blocks";

const GAMES = ["Valorant", "League of Legends", "Counter-Strike 2", "Rocket League"];

const PAGES = [
  { href: "/fonctionnalites", title: "Fonctionnalités", text: "Planning jour, semaine et mois, dispos des joueurs, stats des matchs, recherche." },
  { href: "/bot-discord", title: "Bot Discord", text: "Les joueurs convoqués sont pingés avant chaque scrim ou match, avec l'heure et les maps." },
  { href: "/faq", title: "FAQ", text: "Comptes des joueurs, plusieurs jeux, stockage des données, fuseaux horaires." },
];

/** Vraies captures du site (public/screens), prises sur une base de démo avec des équipes fictives */
function Shot({ src, alt, width, height, caption, priority }: { src: string; alt: string; width: number; height: number; caption: string; priority?: boolean }) {
  return (
    <figure>
      <Image src={src} alt={alt} width={width} height={height} priority={priority} className="w-full rounded-lg border border-line" />
      <figcaption className="mt-2 text-sm text-gray-500">{caption}</figcaption>
    </figure>
  );
}

export default function Home() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 sm:pt-20">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-end">
          <h1 className="font-display text-5xl font-semibold leading-[0.95] tracking-tight sm:text-6xl">Le planning de toutes tes équipes</h1>
          <div>
            <p className="text-gray-400">
              Matchs, scrims, entraînements et VOD reviews sur un seul calendrier. Les joueurs donnent leurs dispos sur leur page perso et le
              bot les prévient avant chaque créneau.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/login" className="btn-primary px-4 py-2.5">
                Créer mon espace
              </Link>
              <Link href="/fonctionnalites" className="btn-ghost px-4 py-2.5">
                Fonctionnalités
              </Link>
            </div>
          </div>
        </div>
        <div className="mt-10">
          <Shot
            src="/screens/planning-2026.webp"
            width={1440}
            height={900}
            priority
            alt="Vue semaine du planning avec trois équipes : scrims, entraînements, matchs et le nombre de joueurs présents sur chaque créneau"
            caption={`La semaine de trois équipes sur un seul planning. Jeux pris en charge : ${GAMES.join(", ")}.`}
          />
        </div>
      </section>

      <section className="mx-auto mt-16 grid max-w-6xl gap-8 px-4 sm:px-6 md:grid-cols-[1fr_1.45fr] md:items-start">
        <Shot
          src="/screens/strat-2026.webp"
          width={702}
          height={702}
          alt="Tableau de strat Valorant sur Ascent : agents de l'équipe, smokes, flèches de déplacement et position du spike"
          caption="Tableau de strat : agents, utilitaires et déplacements sur la minimap, exportable en image pour Discord."
        />
        <Shot
          src="/screens/match-2026.webp"
          width={1440}
          height={820}
          alt="Page d'un scrim terminé : score 2-0, résultat par map et statistiques de chaque joueur"
          caption="Après le match : score, maps et stats par joueur. Pour Valorant, les stats sont importées automatiquement."
        />
      </section>

      <section className="mx-auto mt-16 grid max-w-6xl border-y border-line px-4 sm:px-6 md:grid-cols-3 md:divide-x md:divide-line">
        {PAGES.map((p) => (
          <Link key={p.href} href={p.href} className="group py-6 md:px-6 md:first:pl-0 md:last:pr-0">
            <h2 className="font-display text-lg font-semibold group-hover:text-accent">{p.title}</h2>
            <p className="mt-1 text-sm text-gray-400">{p.text}</p>
          </Link>
        ))}
      </section>

      <CtaBand />
    </>
  );
}
