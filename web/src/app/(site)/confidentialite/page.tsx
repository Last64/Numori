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
        <li>Les comptes : nom, adresse e-mail, rôle, identifiant Google ou Discord s&apos;ils servent à se connecter, mot de passe chiffré s&apos;il y en a un, et la clé de la double authentification si elle est activée.</li>
        <li>Les équipes : nom, jeu, couleur, salon et webhook Discord.</li>
        <li>Les joueurs : pseudo, rôle, remplaçant ou non, identifiant Discord et Riot ID s&apos;ils sont renseignés.</li>
        <li>Le planning : événements, adversaires, lieux, notes, options de jeu.</li>
        <li>Les disponibilités : réponses aux événements, créneaux de la semaine, présence notée après coup.</li>
        <li>Les résultats et statistiques des matchs, les tableaux de strat, les tournois et les tickets de support.</li>
        <li>Les fiches adversaires : notes, joueurs adverses et liens saisis par le staff.</li>
        <li>
          Les VODs déposées par le staff et leurs remarques horodatées (avec les joueurs mentionnés). Une vidéo n&apos;est visible que
          par le staff du club et les joueurs de l&apos;équipe, et elle est effacée avec ses remarques 30 jours après son dépôt. Les
          vidéos ne sont pas copiées dans les sauvegardes.
        </li>
        <li>Les créneaux de scrim publiés sur la page Scrims, les demandes envoyées et le contact laissé par le club.</li>
        <li>Les réglages de la page publique du club : son adresse et l&apos;affichage ou non des pseudos.</li>
        <li>Les abonnements aux notifications des joueurs qui les activent (adresse technique fournie par leur navigateur).</li>
        <li>
          Un journal d&apos;utilisation : connexions du staff, rubriques ouvertes, réponses et créneaux des joueurs, événements créés et
          rappels envoyés, avec la date. Sans adresse IP ni information sur l&apos;appareil. Seul l&apos;éditeur le consulte, pour améliorer
          le site ; il est effacé au bout de 13 mois.
        </li>
        <li>
          Un journal des erreurs du site : l&apos;adresse de la page (sans ses paramètres), le message d&apos;erreur et l&apos;heure, pour
          corriger les bugs. Il est effacé au bout de 90 jours.
        </li>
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
    title: "Accès de l'éditeur",
    body: (
      <p>
        Pour corriger un problème signalé ou constaté (lien d&apos;équipe, salon Discord, joueur ou compte en double), l&apos;éditeur du
        site peut ouvrir l&apos;espace d&apos;un club en mode support, deux heures au plus. Chaque modification qu&apos;il y fait est
        enregistrée avec la date, et il ne s&apos;en sert pour rien d&apos;autre.
      </p>
    ),
  },
  {
    title: "À qui c'est envoyé",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong className="text-gray-200">Les autres clubs sur Numori</strong>, seulement si le club utilise la page Scrims : un créneau publié
          montre le nom du club, l&apos;équipe, le jeu, la date, le niveau et le format. Le contact laissé par le club n&apos;est montré
          qu&apos;au club dont la demande est acceptée. Les joueurs n&apos;y apparaissent jamais.
        </li>
        <li>
          <strong className="text-gray-200">Tout le monde</strong>, seulement si le propriétaire active la page publique du club : le nom du
          club, les équipes, les prochains matchs officiels et tournois, les derniers résultats, et les pseudos et rôles des joueurs si le
          club l&apos;a choisi. Jamais les scrims, les entraînements, les notes ni les identifiants Discord.
        </li>
        <li>
          <strong className="text-gray-200">Google et Discord</strong> : seulement pour se connecter, si on choisit ce moyen. Numori reçoit le nom,
          l&apos;adresse e-mail et l&apos;identifiant du compte.
        </li>
        <li>
          <strong className="text-gray-200">Discord</strong> : les rappels et relances postés par le bot dans le salon de l&apos;équipe, avec les pseudos et les
          mentions des joueurs convoqués, et les remarques de VOD qui mentionnent un joueur (texte et moment de la vidéo).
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
          <strong className="text-gray-200">Anthropic</strong> : seulement si le staff utilise la lecture d&apos;une capture du tableau des scores.
          L&apos;image (avec les pseudos qu&apos;elle montre) est envoyée pour être lue, puis les stats reviennent dans le formulaire du
          match. Numori ne garde pas l&apos;image, et Anthropic ne s&apos;en sert pas pour entraîner ses modèles.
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
        Un cookie pour rester connecté, un cookie temporaire (10 minutes) pendant une connexion avec Google ou Discord, et un cookie
        qui retient si le guide de démarrage est masqué. Un joueur qui ouvre l&apos;espace joueur avec Discord reçoit un cookie de
        connexion (90 jours) qui ne contient que son identifiant Discord, signé. Pas de
        publicité, pas de pistage, pas d&apos;outil de mesure d&apos;audience extérieur : le journal d&apos;utilisation reste sur le serveur de Numori et
        n&apos;ajoute aucun cookie. Les joueurs n&apos;ont pas de compte : leur lien perso contient un jeton
        signé qui ne donne accès qu&apos;à leurs propres réponses, et le téléphone le garde pour rouvrir l&apos;appli.
      </p>
    ),
  },
  {
    title: "Durée et suppression",
    body: (
      <p>
        Les données d&apos;un club restent tant que le club les garde. Supprimer un joueur sur la page Équipes efface son profil, ses
        disponibilités, ses stats et ses notifications ; supprimer une équipe efface aussi ses joueurs et ses événements. Un joueur
        peut effacer lui-même ses données depuis sa page perso (« Effacer mes données », en bas de page) : il quitte l&apos;équipe et
        le club est prévenu. Le propriétaire d&apos;un espace peut exporter toutes les données du club ou supprimer l&apos;espace depuis
        la page Accès. Pour supprimer un compte, ou pour voir ou corriger ses données, il suffit d&apos;écrire à {LEGAL.contact} : la
        demande est traitée sous un mois. Une donnée effacée disparaît des sauvegardes au bout de 30 jours au plus. En cas de
        désaccord, il est possible de saisir la CNIL (cnil.fr).
      </p>
    ),
  },
  {
    title: "Joueurs mineurs",
    body: (
      <p>
        Beaucoup de joueurs d&apos;esport sont mineurs. Numori ne leur demande pas de compte et n&apos;enregistre que ce que le club saisit
        ou ce que le joueur répond. C&apos;est au club de n&apos;inscrire que les données utiles, et d&apos;obtenir l&apos;accord des parents
        quand il le faut, notamment pour les moins de 15 ans. Un parent peut demander l&apos;effacement des données de son enfant au club
        ou à {LEGAL.contact}.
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
