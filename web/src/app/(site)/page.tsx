import Link from "next/link";
import { CtaBand } from "@/components/site/blocks";
import { DiscordPreview } from "@/components/site/previews";

const GAMES = [
  { name: "Valorant", color: "#d4545f" },
  { name: "League of Legends", color: "#c3a265" },
  { name: "Counter-Strike 2", color: "#d1923a" },
  { name: "Rocket League", color: "#4b88d6" },
];

const STEPS = [
  { title: "Planifie", text: "Scrims, matchs, entraînements et reviews de toutes tes équipes, avec l'adversaire, les maps et le format." },
  { title: "Convoque", text: "Choisis qui joue. Les créneaux suggérés croisent les dispos de la semaine pour trouver le bon moment." },
  { title: "Les joueurs répondent", text: "Chacun a sa page perso, sans compte : présent, absent ou remplaçant, et ses dispos de la semaine." },
  { title: "Le bot pinge", text: "Une heure avant, les joueurs convoqués sont mentionnés sur Discord avec l'heure, l'adversaire et les maps." },
];

const FEATURES = [
  { title: "Plusieurs équipes, plusieurs jeux", text: "Un seul planning pour tout le club, filtrable par jeu et par équipe." },
  { title: "Dispos et créneaux suggérés", text: "La grille de la semaine montre qui est là, et propose les créneaux où la lineup est complète." },
  { title: "Tableaux de strat", text: "Maps Valorant et CS2, draft LoL : positions, utilitaires et déplacements, exportables en image." },
  { title: "Stats des matchs", text: "Score par map et stats par joueur. Pour Valorant, elles s'importent toutes seules après le match." },
  { title: "Tournois", text: "Arbre à élimination directe ou championnat, avec une page publique à partager." },
  { title: "Appli sur téléphone", text: "Numori s'installe sur l'écran d'accueil et envoie les convocations en notification." },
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

export default function Home() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 sm:pt-20">
        <div className="max-w-3xl">
          <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">Planifie tes scrims. Tes joueurs répondent. Le bot les pinge.</h1>
          <p className="mt-5 max-w-2xl text-lg text-gray-400">
            Numori réunit le planning de toutes tes équipes esport, les dispos des joueurs et les rappels Discord. Prêt en cinq minutes.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/login" className="btn-primary px-5 py-2.5 text-base">
              Créer mon espace
            </Link>
            <Link href="/fonctionnalites" className="btn-ghost px-5 py-2.5 text-base">
              Voir les fonctionnalités
            </Link>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-400" aria-label="Jeux pris en charge">
            {GAMES.map((g) => (
              <li key={g.name} className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-[2px]" style={{ background: g.color }} aria-hidden />
                {g.name}
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-12">
          <Shot
            src="/screens/accueil-planning.webp" sizes="(min-width: 1200px) 1104px, calc(100vw - 32px)"
            width={2400}
            height={1360}
            priority
            alt="Semaine de trois équipes sur le planning Numori : scrims, matchs et entraînements, avec l'heure, l'adversaire et le nombre de joueurs prêts"
          />
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight">Comment ça marche</h2>
        <ol className="mt-8 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="bg-surface p-5">
              <span className="font-mono text-sm text-accent">0{i + 1}</span>
              <h3 className="mt-2 font-semibold">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-gray-400">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto mt-16 grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_0.62fr] lg:items-start">
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-semibold tracking-tight">Les dispos de la semaine, et le bon créneau</h2>
          <p className="text-gray-400">
            Les joueurs remplissent leur grille de 18 h à minuit. Le staff voit d&apos;un coup d&apos;œil où la lineup est complète, et Numori propose les
            meilleurs créneaux pour caler un scrim.
          </p>
          <Shot src="/screens/accueil-dispos.webp" sizes="(min-width: 1200px) 640px, (min-width: 1024px) 55vw, calc(100vw - 32px)" width={2400} height={1068} alt="Grille des dispos d'une équipe avec les créneaux suggérés : mardi 20 h à 22 h, lineup complète" />
        </div>
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-semibold tracking-tight">La page du joueur</h2>
          <p className="text-gray-400">Sans compte ni mot de passe : un lien perso, ses événements, ses réponses et ses notifications.</p>
          <Shot src="/screens/accueil-joueur.webp" sizes="320px" width={780} height={1300} className="mx-auto max-w-xs" alt="Page d'un joueur sur téléphone : prochains événements avec les boutons présent, incertain et absent" />
        </div>
      </section>

      <section className="mx-auto mt-20 grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.8fr_1fr] lg:items-center">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight">Le rappel sur Discord</h2>
          <p className="mt-3 text-gray-400">
            Une heure avant, le bot mentionne les joueurs convoqués dans le salon de l&apos;équipe, avec l&apos;heure, l&apos;adversaire, les maps et ceux qui
            n&apos;ont pas encore répondu. Pas de commande à apprendre.
          </p>
          <Link href="/bot-discord" className="mt-4 inline-block text-sm text-accent hover:underline">
            Tout sur le bot
          </Link>
        </div>
        <DiscordPreview />
      </section>

      <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight">Et aussi</h2>
        <div className="mt-8 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="border-t border-line pt-4">
              <h3 className="font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-gray-400">{f.text}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-[0.55fr_1fr]">
          <Shot src="/screens/accueil-strat.webp" sizes="(min-width: 1200px) 390px, (min-width: 768px) 33vw, calc(100vw - 32px)" width={1200} height={1200} alt="Tableau de strat CS2 sur Mirage : positions des joueurs, smokes et trajets vers le site B" />
          <Shot src="/screens/accueil-match.webp" sizes="(min-width: 1200px) 700px, (min-width: 768px) 60vw, calc(100vw - 32px)" width={2400} height={1300} alt="Page d'un match terminé : victoire 2 à 1, score par map et statistiques de chaque joueur" />
        </div>
      </section>

      <CtaBand text="Crée ton espace, ajoute ta première équipe et ton prochain scrim." />
    </>
  );
}
