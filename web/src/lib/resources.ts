/**
 * Centre de ressources du support. Ce sont des protocoles de club à adapter :
 * les règlements officiels d'un tournoi passent toujours avant.
 * `games` limite une fiche à certains jeux (ids de lib/games.ts) ; sans `games`, elle vaut pour tous.
 */

export type Resource = { id: string; title: string; body: string; games?: string[] };
export type Template = { id: string; title: string; body: string };
export type ResourceSection = { id: string; title: string; items: Resource[] };

export const RESOURCE_SECTIONS: ResourceSection[] = [
  {
    id: "scrim",
    title: "Protocole de scrim",
    items: [
      {
        id: "retard",
        title: "Gestion du retard",
        body: "Lobby prêt 10 min avant l'heure. Au-delà de 10 min de retard sans nouvelles, l'équipe qui attend peut annuler sans que ce soit compté comme une annulation abusive. Si on est en retard : prévenir le contact adverse dès qu'on le sait, avec une heure réaliste.",
      },
      {
        id: "pauses",
        title: "Pauses techniques",
        body: "Une pause tech se demande dans le chat avant de la prendre, avec la raison (crash, connexion, matériel). Durée indicative : 5 min par pause, 10 min cumulées par map. Une pause tactique ne se prend qu'avec l'accord de l'adversaire en scrim.",
      },
      {
        id: "vod",
        title: "Enregistrement des VODs",
        body: "Chaque joueur enregistre son écran (OBS) ou on récupère le replay ou la démo du jeu. Le coach dépose le lien dans le Strat Hub de l'événement, avec des timestamps sur les rounds clés, le jour même.",
      },
      {
        id: "annulation",
        title: "Annuler un scrim",
        body: "Prévenir au moins 2 h avant. Moins de 2 h avant, chercher d'abord un remplaçant (bouton Appel sub sur l'événement) avant d'annuler.",
      },
    ],
  },
  {
    id: "tournoi",
    title: "Règlement de tournoi (rappels)",
    items: [
      {
        id: "checkin",
        title: "Check-in",
        body: "Le check-in se fait à l'heure indiquée sur le bracket (champ Check-in de l'événement). Le capitaine s'en charge ; un remplaçant inscrit peut le faire s'il en a le droit. Un check-in manqué entraîne en général un forfait.",
      },
      {
        id: "forfait",
        title: "Forfait et retard en officiel",
        body: "Les délais de tolérance dépendent de l'organisateur : relire le règlement du tournoi avant chaque match et noter le délai dans les notes de l'événement.",
      },
      {
        id: "preuves",
        title: "Garder des preuves",
        body: "En officiel, faire une capture de l'écran de fin de chaque map (score et pseudos) et garder la VOD. Sans preuve, une contestation a peu de chances d'aboutir.",
      },
    ],
  },
  {
    id: "serveurs",
    title: "Configurer un serveur ou un lobby",
    items: [
      {
        id: "valorant-lobby",
        games: ["valorant"],
        title: "Valorant : partie personnalisée",
        body: "Mode Standard, la map prévue, le bon serveur (région la plus proche des deux équipes). Activer le mode tournoi s'il est proposé dans les options, et vérifier les réglages de prolongation selon le format convenu. Les noms des options changent selon les patchs : à vérifier avant le scrim.",
      },
      {
        id: "cs2-cfg",
        games: ["cs2"],
        title: "CS2 : serveur de match",
        body: "Commandes utiles en console serveur : mp_maxrounds 24 (MR12) ; mp_overtime_enable 1 et mp_overtime_maxrounds 6 (prolongations MR3) ; mp_warmup_end pour lancer ; mp_pause_match et mp_unpause_match pour les pauses ; sv_password pour le mot de passe ; tv_enable 1 puis tv_record nom_demo pour enregistrer la démo.",
      },
      {
        id: "lol-lobby",
        games: ["lol"],
        title: "LoL : partie personnalisée",
        body: "Faille de l'invocateur, 5v5, mode Tournoi (draft avec bans). Décider à l'avance du côté (Blue/Red) de chaque game et le noter dans l'événement. Pour un bloc de scrim, garder le même lobby entre les games.",
      },
      {
        id: "rl-private",
        games: ["rocketleague"],
        title: "Rocket League : match privé",
        body: "Match privé avec nom et mot de passe, la bonne région et la taille d'équipe (3v3 ou 2v2), sans mutateurs. Le nombre de games de la série (BO5, BO7) se compte à la main ; noter les scores dans le compte-rendu.",
      },
    ],
  },
];

export const TEMPLATES: Template[] = [
  {
    id: "contest-score",
    title: "Contester un score",
    body: `Bonjour,

Nous contestons le score du match [ÉQUIPE A] vs [ÉQUIPE B] du [DATE], map [MAP].
Score déclaré : [SCORE DÉCLARÉ] — score réel : [SCORE RÉEL].
Preuves : [LIEN CAPTURE / VOD avec timestamp].

Merci de vérifier et de corriger le résultat.
[PSEUDO], capitaine de [ÉQUIPE]`,
  },
  {
    id: "report-behavior",
    title: "Signaler un comportement",
    body: `Bonjour,

Pendant le scrim [ÉQUIPE A] vs [ÉQUIPE B] du [DATE], le joueur [PSEUDO ADVERSE] a eu le comportement suivant : [DESCRIPTION FACTUELLE].
Moment : [MAP / ROUND / TIMESTAMP DE LA VOD].
Preuves : [LIEN].

Nous souhaitons que ce soit pris en compte pour les prochains scrims.
[PSEUDO], [ÉQUIPE]`,
  },
  {
    id: "cancel-abuse",
    title: "Annulation de dernière minute",
    body: `Bonjour,

Le scrim prévu le [DATE] à [HEURE] contre [ÉQUIPE] a été annulé [X] minutes avant le début, sans solution de remplacement.
C'est la [Nᵉ] fois. Pourriez-vous nous prévenir au moins 2 h avant à l'avenir ?
[PSEUDO], [ÉQUIPE]`,
  },
  {
    id: "remake",
    title: "Demander un remake",
    body: `Bonjour,

Nous demandons un remake de la map [MAP] (score au moment de l'incident : [SCORE]) à cause de [PROBLÈME TECHNIQUE : crash serveur, déconnexion…].
Moment : [ROUND / TIMESTAMP]. Preuves : [LIEN].
[PSEUDO], [ÉQUIPE]`,
  },
];
