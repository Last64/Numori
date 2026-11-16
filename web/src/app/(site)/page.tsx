import Link from "next/link";
import { EventTypeIcon } from "@/components/icons";
import { CtaBand } from "@/components/site/blocks";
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
    text: "Un seul planning pour toutes les équipes du club. Tu convoques, tu vois qui a répondu, tu notes les résultats. Plus besoin de relancer chaque joueur en message privé.",
  },
  {
    title: "Les joueurs",
    text: "Aucun compte à créer : un lien perso suffit. Ils répondent aux convocations, remplissent leurs dispos et reçoivent un ping sur Discord avant chaque événement.",
  },
  {
    title: "Le club",
    text: "Plusieurs équipes et plusieurs jeux dans le même espace, plusieurs membres du staff, et une page publique pour montrer les équipes et les résultats.",
  },
];

const SETUP = [
  { title: "Crée ton espace", text: "Avec Google ou Discord. L'espace du club est prêt tout de suite." },
  { title: "Ajoute une équipe", text: "Nom, jeu, couleur, puis le roster : titulaires, remplaçants et rôles." },
  { title: "Relie le bot", text: "Invite-le sur ton serveur Discord et choisis le salon des rappels." },
  { title: "Envoie les liens perso", text: "Chaque joueur reçoit le sien : il répond et remplit ses dispos." },
];

const COMPETITION = [
  {
    title: "Scrims entre clubs",
    text: "Publie un créneau libre (jeu, horaire, niveau, format) : les autres clubs qui jouent au même jeu le voient et proposent une équipe. Tu acceptes, le scrim s'ajoute au planning des deux clubs.",
  },
  {
    title: "Tournois",
    text: "Élimination simple ou double, championnat, ou poules puis phase finale. Les scores font avancer l'arbre, et une page publique se partage aux équipes.",
  },
  {
    title: "Fiches adversaires",
    text: "Tous les matchs contre une équipe réunis : bilan, résultats par map, prochaine rencontre, et tes notes sur leurs joueurs et leur style.",
  },
  {
    title: "Page publique du club",
    text: "numori.fr/club/ton-club : équipes, prochains matchs officiels et derniers résultats. Les scrims, les notes et les identifiants restent privés.",
  },
];

const PER_GAME = [
  { name: "Valorant", color: "#d4545f", options: "Maps, veto, BO1 à BO7", board: "Maps et agents", stats: "ACS, ADR, HS%, first bloods, import automatique après le match" },
  { name: "League of Legends", color: "#c3a265", options: "Side, bloc de scrim, fearless draft", board: "Draft (bans et picks)", stats: "KDA, creeps, dégâts, vision" },
  { name: "Counter-Strike 2", color: "#d1923a", options: "Maps, side de départ, config MR12", board: "Maps et utilitaires", stats: "ADR, HS%, MVP de round" },
  { name: "Rocket League", color: "#4b88d6", options: "3v3 ou 2v2, série BO3 à BO7", board: "Lien vers ton tableau (Miro, Excalidraw)", stats: "Score, buts, passes, arrêts, tirs" },
];

const FAQ = [
  { q: "Combien ça coûte ?", a: "Rien pour le moment. Si des formules payantes arrivent, elles seront annoncées à l'avance et rien ne sera facturé sans ton accord." },
  { q: "Les joueurs doivent-ils créer un compte ?", a: "Non. Chaque joueur a un lien perso qui ne donne accès qu'à ses propres réponses. Il peut le retrouver avec Discord s'il le perd." },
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

/** Une fonctionnalité : titre, explication, liste de détails concrets, et la capture qui la montre */
function Feature({ title, text, points, visual, flip = false }: { title: string; text: string; points: string[]; visual: React.ReactNode; flip?: boolean }) {
  return (
    <section className="mx-auto mt-24 grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:gap-14">
      <div className={flip ? "lg:order-2" : ""}>
        <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
        <p className="mt-3 text-gray-400">{text}</p>
        <ul className="mt-5 space-y-2.5 text-sm">
          {points.map((p) => (
            <li key={p} className="flex gap-3 text-gray-300">
              <span className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-[1px] bg-accent" aria-hidden />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className={flip ? "lg:order-1" : ""}>{visual}</div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 sm:pt-20">
        <div className="max-w-3xl">
          <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">Planifie tes scrims. Tes joueurs répondent. Le bot les ping.</h1>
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
              <li key={g.name} className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-[2px]" style={{ background: g.color }} aria-hidden />
                {g.name}
              </li>
            ))}
          </ul>
        </div>
        <figure className="mt-12">
          <Shot
            src="/screens/accueil-planning.webp"
            sizes="(min-width: 1200px) 1104px, calc(100vw - 32px)"
            width={2400}
            height={1360}
            priority
            alt="Semaine de trois équipes sur le planning Numori : scrims, matchs et entraînements, avec l'heure, l'adversaire et le nombre de joueurs prêts"
          />
          <figcaption className="mt-3 text-sm text-gray-500">
            La semaine de trois équipes : chaque bloc indique le type, l&apos;heure, l&apos;adversaire et combien de joueurs ont confirmé.
          </figcaption>
        </figure>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight">Pour qui</h2>
        <div className="mt-8 grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-3">
          {AUDIENCE.map((a) => (
            <div key={a.title} className="bg-surface p-5">
              <h3 className="font-semibold">{a.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-400">{a.text}</p>
            </div>
          ))}
        </div>
      </section>

      <Feature
        title="Le planning de tout le club"
        text="Toutes les équipes sur une seule semaine, filtrable par jeu et par équipe. Chaque événement garde ce qu'il faut savoir avant de jouer."
        points={[
          "Vues jour, semaine, mois et liste ; un clic sur un jour pour ajouter, sur un événement pour modifier.",
          "Adversaire, maps, format (BO1 à BO7), lieu ou lien, notes, et les options propres au jeu.",
          "Semaine type : tes entraînements réguliers posés en une fois.",
          "Convocation des joueurs, et alerte au staff si la lineup est incomplète avant un match.",
          "Abonnement d'agenda (Google, iPhone) mis à jour tout seul, pour le staff comme pour les joueurs.",
        ]}
        visual={
          <div className="rounded-lg border border-line bg-surface p-5">
            <div className="text-sm font-medium text-gray-300">Types d&apos;événements</div>
            <div className="mt-4 flex flex-wrap gap-2">
              {EVENT_TYPES.map((type) => (
                <span key={type} className="flex items-center gap-2 rounded-md border border-line px-3 py-1.5 text-sm text-gray-300">
                  <EventTypeIcon type={type} className="h-4 w-4" /> {EVENT_TYPE_INFO[type].label}
                </span>
              ))}
            </div>
            <p className="mt-5 border-t border-line pt-4 text-sm text-gray-400">
              Ctrl K pour retrouver n&apos;importe quel scrim, adversaire, note ou joueur.
            </p>
          </div>
        }
      />

      <Feature
        flip
        title="Les dispos de la semaine, et le bon créneau"
        text="Chaque joueur remplit sa grille de la semaine. Tu vois d'un coup d'œil où la lineup est complète, et Numori propose les meilleurs créneaux pour caler un scrim."
        points={[
          "Grille de 18 h à minuit, par demi-heure : dispo, peut-être ou absent.",
          "« Comme la semaine dernière » : les joueurs reprennent leur grille en un clic.",
          "Créneaux suggérés : d'abord ceux où toute la lineup est là, puis ceux qui dépendent d'un incertain, en évitant les événements déjà prévus.",
        ]}
        visual={
          <Shot
            src="/screens/accueil-dispos.webp"
            sizes="(min-width: 1200px) 530px, (min-width: 1024px) 45vw, calc(100vw - 32px)"
            width={2400}
            height={1068}
            alt="Grille des dispos d'une équipe avec les créneaux suggérés : mardi 20 h à 22 h, lineup complète"
          />
        }
      />

      <Feature
        title="La page du joueur, sans compte"
        text="Un lien perso, ouvert sur téléphone ou ordinateur. Le joueur y trouve tout ce qui le concerne, et rien d'autre."
        points={[
          "Ses prochains événements : disponible, incertain, absent ou dispo en remplaçant.",
          "Ses dispos de la semaine, et l'abonnement à l'agenda de l'équipe.",
          "Notifications sur le téléphone pour chaque convocation (appli installable).",
          "Ses propres stats : taux de réponse, présence, ponctualité et performances.",
          "Il peut relier son Discord pour recevoir les pings, ou effacer ses données lui-même.",
        ]}
        visual={
          <Shot
            src="/screens/accueil-joueur.webp"
            sizes="320px"
            width={780}
            height={1300}
            className="mx-auto max-w-xs"
            alt="Page d'un joueur sur téléphone : prochains événements avec les boutons présent, incertain et absent"
          />
        }
      />

      <Feature
        flip
        title="Le rappel sur Discord"
        text="Une heure avant chaque événement, le bot poste un message dans le salon de l'équipe. Pas de commande à apprendre."
        points={[
          "Les joueurs convoqués sont mentionnés, avec l'heure, l'adversaire, les maps et le format.",
          "Ceux qui n'ont pas encore répondu sont listés, pour les relancer.",
          "Depuis le site, tu peux aussi envoyer une annonce ou un appel aux remplaçants dans le salon.",
        ]}
        visual={<DiscordPreview />}
      />

      <Feature
        title="Résultats et stats"
        text="Après un match ou un scrim, tu notes le score. Les stats s'additionnent sur la durée, par joueur et par équipe."
        points={[
          "Score par map ou par game, sides, et stats de chaque joueur selon le jeu.",
          "Pour Valorant, les stats des joueurs s'importent toutes seules après le match.",
          "Présence et ponctualité notées après coup, pour voir qui est fiable.",
          "Bilan par map et contre chaque adversaire.",
        ]}
        visual={
          <Shot
            src="/screens/accueil-match.webp"
            sizes="(min-width: 1200px) 530px, (min-width: 1024px) 45vw, calc(100vw - 32px)"
            width={2400}
            height={1300}
            alt="Page d'un match terminé : victoire 2 à 1, score par map et statistiques de chaque joueur"
          />
        }
      />

      <Feature
        flip
        title="Tableaux de strat"
        text="Prépare tes exécutions avant le scrim et partage-les à l'équipe."
        points={[
          "Maps Valorant et CS2 : positions des joueurs, utilitaires, flèches et trajets.",
          "Draft LoL : bans et picks des deux côtés.",
          "Export en image, à poster sur Discord.",
        ]}
        visual={
          <Shot
            src="/screens/accueil-strat.webp"
            sizes="(min-width: 1200px) 420px, (min-width: 1024px) 40vw, calc(100vw - 32px)"
            width={1200}
            height={1200}
            className="mx-auto max-w-md"
            alt="Tableau de strat CS2 sur Mirage : positions des joueurs, smokes et trajets vers le site B"
          />
        }
      />

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight">Pour la compétition</h2>
        <div className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {COMPETITION.map((c) => (
            <div key={c.title} className="border-t border-line pt-4">
              <h3 className="font-semibold">{c.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-gray-400">{c.text}</p>
            </div>
          ))}
        </div>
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
                  <td className="whitespace-nowrap px-4 py-3 font-medium">
                    <span className="mr-2 inline-block h-2 w-2 rounded-[2px] align-middle" style={{ background: g.color }} aria-hidden />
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
        <h2 className="font-display text-3xl font-semibold tracking-tight">Mise en route</h2>
        <ol className="mt-8 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {SETUP.map((s, i) => (
            <li key={s.title} className="bg-surface p-5">
              <span className="font-mono text-sm text-accent">0{i + 1}</span>
              <h3 className="mt-2 font-semibold">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-gray-400">{s.text}</p>
            </li>
          ))}
        </ol>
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
