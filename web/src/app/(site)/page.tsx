import { Bell, CalendarDays, ChartColumn, ClipboardList, Crosshair, LayoutGrid, Shield, Smartphone, Trophy } from "lucide-react";
import Link from "next/link";
import { EventTypeIcon } from "@/components/icons";
import { CtaBand } from "@/components/site/blocks";
import FeatureTabs, { type FeatureTab } from "@/components/site/FeatureTabs";
import { DiscordPreview } from "@/components/site/previews";
import { EVENT_TYPES } from "@/lib/constants";
import { EVENT_TYPE_INFO } from "@/lib/labels";

const GAMES = [
  { name: "Valorant", color: "#d4545f" },
  { name: "League of Legends", color: "#c3a265" },
  { name: "Counter-Strike 2", color: "#d1923a" },
  { name: "Rocket League", color: "#4b88d6" },
];

const AUDIENCE = [
  {
    title: "Le manager et le staff",
    color: "#5b6ee1",
    icon: ClipboardList,
    text: "Un seul planning pour toutes les équipes du club. Tu convoques, tu vois qui a répondu, tu notes les résultats. Plus besoin de relancer chaque joueur en message privé.",
  },
  {
    title: "Les joueurs",
    color: "#4f9e72",
    icon: Smartphone,
    text: "Aucun compte à créer : un lien d'équipe dans le salon, ils choisissent leur pseudo. Ils répondent aux convocations, donnent leurs dispos et reçoivent un ping avant chaque événement.",
  },
  {
    title: "Le club",
    color: "#cf9440",
    icon: Shield,
    text: "Plusieurs équipes et plusieurs jeux dans le même espace, plusieurs membres du staff, et une page publique pour montrer les équipes et les résultats.",
  },
];

const SETUP = [
  { title: "Crée ton équipe", color: "#5b6ee1", text: "Avec Google ou Discord, puis le nom, le jeu et le roster : titulaires et remplaçants." },
  { title: "Relie Discord", color: "#5865f2", text: "Invite le bot sur ton serveur et choisis le salon des rappels." },
  { title: "Poste le lien d'équipe", color: "#4f9e72", text: "Un seul lien dans le salon : chaque joueur choisit son pseudo et arrive sur sa page." },
];

const PER_GAME = [
  { name: "Valorant", color: "#d4545f", options: "Maps, veto, BO1 à BO7", board: "Maps et agents", stats: "ACS, ADR, HS%, first bloods, import automatique après le match" },
  { name: "League of Legends", color: "#c3a265", options: "Side, bloc de scrim, fearless draft", board: "Draft (bans et picks)", stats: "KDA, creeps, dégâts, vision" },
  { name: "Counter-Strike 2", color: "#d1923a", options: "Maps, side de départ, config MR12", board: "Maps et utilitaires", stats: "ADR, HS%, MVP de round" },
  { name: "Rocket League", color: "#4b88d6", options: "3v3 ou 2v2, série BO3 à BO7", board: "Lien vers ton tableau (Miro, Excalidraw)", stats: "Score, buts, passes, arrêts, tirs" },
];

const FAQ = [
  { q: "Combien ça coûte ?", a: "Rien pour le moment. Si des formules payantes arrivent, elles seront annoncées à l'avance et rien ne sera facturé sans ton accord." },
  { q: "Les joueurs doivent-ils créer un compte ?", a: "Non. Ils ouvrent le lien d'équipe, choisissent leur pseudo et arrivent sur leur page. Ceux qui ont relié Discord le confirment avec Discord, pour que personne ne réponde à leur place." },
  { q: "Faut-il apprendre des commandes Discord ?", a: "Non. Le bot ne fait qu'envoyer un ping aux joueurs avant les événements. Tout le reste se fait sur le site, ordinateur ou téléphone." },
];

/**
 * Captures réelles du site (public/screens), prises en double résolution sur une base de démo
 * avec des équipes fictives : nettes sur les écrans haute définition.
 */
function Shot({
  src,
  alt,
  width,
  height,
  sizes,
  priority,
  className = "",
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** largeur affichée, pour que le navigateur choisisse la bonne version (scripts/screens.mjs) */
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const srcSet = [...SHOT_WIDTHS.filter((w) => w < width).map((w) => `${src.replace(/\.webp$/, `-${w}.webp`)} ${w}w`), `${src} ${width}w`].join(", ");
  return (
    // eslint-disable-next-line @next/next/no-img-element -- versions réduites préparées à l'avance, pas d'optimisation à la volée sur le petit serveur
    <img
      src={src}
      srcSet={srcSet}
      sizes={sizes}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      className={`h-auto w-full rounded-lg border border-line ${className}`}
    />
  );
}
const SHOT_WIDTHS = [400, 800, 1200, 1600];
const HALF = "(min-width: 1200px) 530px, (min-width: 1024px) 45vw, calc(100vw - 32px)";

const TABS: FeatureTab[] = [
  {
    id: "planning",
    label: "Planning",
    color: "#5b6ee1",
    icon: <CalendarDays className="h-5 w-5" />,
    title: "Le planning de tout le club",
    text: "Toutes les équipes sur une seule semaine, filtrable par jeu et par équipe. Chaque événement garde ce qu'il faut savoir avant de jouer.",
    points: [
      "Vues jour, semaine, mois et liste ; un clic sur un jour pour ajouter, sur un événement pour modifier.",
      "Création rapide : équipe, type, jour, heure et adversaire. Maps, format (BO1 à BO7), convoqués et notes en option.",
      "Semaine type : tes entraînements réguliers posés en une fois.",
      "Alerte au staff si la lineup est incomplète avant un match.",
      "Abonnement d'agenda (Google, iPhone) mis à jour tout seul, pour le staff comme pour les joueurs.",
    ],
    visual: (
      <div className="rounded-lg border border-line bg-surface p-5">
        <div className="text-sm font-medium text-gray-300">Types d&apos;événements</div>
        <div className="mt-4 flex flex-wrap gap-2">
          {EVENT_TYPES.map((type) => (
            <span key={type} className="flex items-center gap-2 rounded-md border border-line px-3 py-1.5 text-sm text-gray-300">
              <EventTypeIcon type={type} className="h-4 w-4" /> {EVENT_TYPE_INFO[type].label}
            </span>
          ))}
        </div>
        <p className="mt-5 border-t border-line pt-4 text-sm text-gray-400">Ctrl K pour retrouver n&apos;importe quel scrim, adversaire, note ou joueur.</p>
      </div>
    ),
  },
  {
    id: "dispos",
    label: "Dispos",
    color: "#4f9e72",
    icon: <LayoutGrid className="h-5 w-5" />,
    title: "Les dispos de la semaine, et le bon créneau",
    text: "Chaque joueur remplit sa grille de la semaine. Tu vois d'un coup d'œil où la lineup est complète, et Numori propose les meilleurs créneaux pour caler un scrim.",
    points: [
      "Grille de 18 h à minuit, par demi-heure : dispo, peut-être ou absent.",
      "« Comme la semaine dernière » : les joueurs reprennent leur grille en un clic.",
      "Créneaux suggérés : d'abord ceux où toute la lineup est là, puis ceux qui dépendent d'un incertain, en évitant les événements déjà prévus.",
    ],
    visual: <Shot src="/screens/accueil-dispos.webp" sizes={HALF} width={2400} height={1068} alt="Grille des dispos d'une équipe avec les créneaux suggérés : mardi 20 h à 22 h, lineup complète" />,
  },
  {
    id: "joueurs",
    label: "Joueurs",
    color: "#4a9a93",
    icon: <Smartphone className="h-5 w-5" />,
    title: "La page du joueur, sans compte",
    text: "Un lien d'équipe posté dans le salon : chaque joueur choisit son pseudo et arrive sur sa page, sur téléphone ou ordinateur.",
    points: [
      "Ses prochains événements : disponible, incertain, absent ou dispo en remplaçant.",
      "Ses dispos de la semaine, et l'abonnement à l'agenda de l'équipe.",
      "Notifications sur le téléphone pour chaque convocation (appli installable).",
      "Ses propres stats : taux de réponse, présence, ponctualité et performances.",
      "Il peut relier son Discord pour recevoir les pings, ou effacer ses données lui-même.",
    ],
    visual: <Shot src="/screens/accueil-joueur.webp" sizes="320px" width={780} height={1300} className="mx-auto max-w-xs" alt="Page d'un joueur sur téléphone : prochains événements avec les boutons présent, incertain et absent" />,
  },
  {
    id: "discord",
    label: "Discord",
    color: "#5865f2",
    icon: <Bell className="h-5 w-5" />,
    title: "Le rappel sur Discord",
    text: "Une heure avant chaque événement, le bot poste un message dans le salon de l'équipe. Pas de commande à apprendre.",
    points: [
      "Les joueurs convoqués sont mentionnés, avec l'heure, l'adversaire, les maps et le format.",
      "Ceux qui n'ont pas encore répondu sont listés, pour les relancer.",
      "Depuis le site, tu peux aussi envoyer une annonce ou un appel aux remplaçants dans le salon.",
    ],
    visual: <DiscordPreview />,
  },
  {
    id: "resultats",
    label: "Résultats",
    color: "#d0595f",
    icon: <ChartColumn className="h-5 w-5" />,
    title: "Résultats et stats",
    text: "Après un match ou un scrim, tu notes le score. Les stats s'additionnent sur la durée, par joueur et par équipe.",
    points: [
      "Score par map ou par game, sides, et stats de chaque joueur selon le jeu.",
      "Pour Valorant, les stats des joueurs s'importent toutes seules après le match.",
      "Présence et ponctualité notées après coup, pour voir qui est fiable.",
      "Bilan par map et contre chaque adversaire.",
    ],
    visual: <Shot src="/screens/accueil-match.webp" sizes={HALF} width={2400} height={1300} alt="Page d'un match terminé : victoire 2 à 1, score par map et statistiques de chaque joueur" />,
  },
  {
    id: "strats",
    label: "Strats",
    color: "#cf9440",
    icon: <Crosshair className="h-5 w-5" />,
    title: "Tableaux de strat",
    text: "Prépare tes exécutions avant le scrim et partage-les à l'équipe.",
    points: ["Maps Valorant et CS2 : positions des joueurs, utilitaires, flèches et trajets.", "Draft LoL : bans et picks des deux côtés.", "Export en image, à poster sur Discord."],
    visual: (
      <Shot
        src="/screens/accueil-strat.webp"
        sizes="(min-width: 1200px) 420px, (min-width: 1024px) 40vw, calc(100vw - 32px)"
        width={1200}
        height={1200}
        className="mx-auto max-w-md"
        alt="Tableau de strat CS2 sur Mirage : positions des joueurs, smokes et trajets vers le site B"
      />
    ),
  },
  {
    id: "competition",
    label: "Compétition",
    color: "#8a75c2",
    icon: <Trophy className="h-5 w-5" />,
    title: "Pour la compétition",
    text: "Des outils pour trouver des scrims, organiser des tournois et connaître tes adversaires.",
    points: [
      "Scrims entre clubs : publie un créneau libre, les clubs qui jouent au même jeu proposent une équipe ; tu acceptes, le scrim s'ajoute au planning des deux clubs.",
      "Tournois : élimination simple ou double, championnat, ou poules puis phase finale, avec une page publique.",
      "Fiches adversaires : bilan, résultats par map, prochaine rencontre et tes notes.",
      "Page publique du club : équipes, prochains matchs officiels et derniers résultats. Scrims, notes et identifiants restent privés.",
    ],
    visual: (
      <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line text-sm sm:grid-cols-2">
        {[
          ["Scrims", "Créneau publié, demandes reçues, scrim ajouté aux deux plannings"],
          ["Tournois", "4 formats, BO1 à BO7, arbre mis à jour avec les scores"],
          ["Adversaires", "Bilan et maps contre chaque équipe"],
          ["Page du club", "numori.fr/club/ton-club"],
        ].map(([t, d]) => (
          <div key={t} className="bg-surface p-4">
            <div className="font-medium">{t}</div>
            <div className="mt-1 text-gray-400">{d}</div>
          </div>
        ))}
      </div>
    ),
  },
];

export default function Home() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 sm:pt-20">
        <div className="max-w-3xl">
          <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            Planifie tes scrims. Tes joueurs répondent. <span className="text-accent">Le bot les ping.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-gray-400">
            Numori est le planning des clubs et des équipes esport : matchs, scrims et entraînements de toutes tes équipes, les dispos des joueurs, les
            convocations et les rappels sur Discord, puis les résultats et les stats.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/login" className="btn-primary px-5 py-2.5 text-base">
              Créer mon espace
            </Link>
            <Link href="/fonctionnalites" className="btn-ghost px-5 py-2.5 text-base">
              Voir les fonctionnalités
            </Link>
          </div>
          <p className="mt-4 text-sm text-gray-500">Gratuit. Prêt en cinq minutes. Les joueurs n&apos;ont pas de compte à créer.</p>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-400" aria-label="Jeux pris en charge">
            {GAMES.map((g) => (
              <li
                key={g.name}
                className="flex items-center gap-2 rounded-md border px-2.5 py-1 font-medium"
                style={{ color: g.color, borderColor: `color-mix(in oklab, ${g.color} 35%, transparent)`, background: `color-mix(in oklab, ${g.color} 10%, transparent)` }}
              >
                <span className="h-2 w-2 rounded-[2px]" style={{ background: g.color }} aria-hidden />
                {g.name}
              </li>
            ))}
          </ul>
        </div>
        <figure className="mt-12 rounded-xl border border-accent/25 bg-accent/10 p-2 sm:p-4">
          <Shot
            src="/screens/accueil-planning.webp"
            sizes="(min-width: 1200px) 1104px, calc(100vw - 32px)"
            width={2400}
            height={1360}
            priority
            alt="Semaine de trois équipes sur le planning Numori : scrims, matchs et entraînements, avec l'heure, l'adversaire et le nombre de joueurs prêts"
          />
          <figcaption className="mt-3 px-1 text-sm text-gray-400">
            La semaine de trois équipes : chaque bloc indique le type, l&apos;heure, l&apos;adversaire et combien de joueurs ont confirmé.
          </figcaption>
        </figure>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight">Pour qui</h2>
        <div className="mt-8 grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-3">
          {AUDIENCE.map((a) => (
            <div key={a.title} className="border-t-2 bg-surface p-5" style={{ borderTopColor: a.color }}>
              <span
                className="flex h-10 w-10 items-center justify-center rounded-lg"
                style={{ background: `color-mix(in oklab, ${a.color} 24%, transparent)`, color: a.color }}
                aria-hidden
              >
                <a.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-semibold">{a.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-400">{a.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight">Ce que fait Numori</h2>
        <div className="mt-6">
          <FeatureTabs tabs={TABS} />
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight">Mise en route</h2>
        <ol className="mt-8 grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-3">
          {SETUP.map((s, i) => (
            <li key={s.title} className="bg-surface p-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full font-mono text-sm font-semibold text-ink" style={{ background: s.color }}>
                {i + 1}
              </span>
              <h3 className="mt-2 font-semibold">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-gray-400">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight">Ce qui change selon le jeu</h2>
        <div className="mt-8 overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-surface text-gray-400">
              <tr>
                <th className="px-4 py-3 font-medium">Jeu</th>
                <th className="px-4 py-3 font-medium">Options du match</th>
                <th className="px-4 py-3 font-medium">Tableau de strat</th>
                <th className="px-4 py-3 font-medium">Stats par joueur</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {PER_GAME.map((g) => (
                <tr key={g.name}>
                  <td className="whitespace-nowrap border-l-2 px-4 py-3 font-medium" style={{ borderLeftColor: g.color, color: g.color }}>
                    {g.name}
                  </td>
                  <td className="px-4 py-3 text-gray-400">{g.options}</td>
                  <td className="px-4 py-3 text-gray-400">{g.board}</td>
                  <td className="px-4 py-3 text-gray-400">{g.stats}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-gray-500">Un autre jeu ? Crée l&apos;équipe quand même : le planning, les dispos et le bot marchent pour tous les jeux.</p>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight">Questions fréquentes</h2>
        <dl className="mt-8 max-w-3xl divide-y divide-line border-y border-line">
          {FAQ.map((f) => (
            <div key={f.q} className="py-4">
              <dt className="font-medium">{f.q}</dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-gray-400">{f.a}</dd>
            </div>
          ))}
        </dl>
        <Link href="/faq" className="mt-4 inline-block text-sm text-accent hover:underline">
          Toutes les questions
        </Link>
      </section>

      <CtaBand text="Crée ton espace, ajoute ta première équipe et ton prochain scrim." />
    </>
  );
}
