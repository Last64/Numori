import { COMPETITIVE_TYPES, type EventType } from "./constants";
import { normalize } from "./text";

/**
 * Registre des jeux. Pour ajouter un jeu : une entrée dans GAMES, rien d'autre.
 * Le formulaire, la validation côté serveur, la grille de dispos et les exports lisent tous cette config.
 */

export type FieldKind = "select" | "multiselect" | "text" | "url" | "time" | "toggle" | "secret";

/** Un champ du formulaire, stocké dans `events.details[key]` */
export type FieldDef = {
  key: string;
  label: string;
  kind: FieldKind;
  /** pour select et multiselect */
  options?: readonly string[];
  placeholder?: string;
  /** types d'événements où le champ apparaît (tous si absent) */
  types?: readonly EventType[];
};

export type EventDetails = Record<string, string | string[] | boolean>;

/**
 * Une colonne de la fiche de stats d'un joueur.
 * total : comment on agrège sur plusieurs maps (somme pour les kills, moyenne pour l'ACS…).
 */
export type StatField = { key: string; label: string; short: string; kind: "int" | "pct"; total: "sum" | "avg"; max?: number };

const KDA: readonly StatField[] = [
  { key: "k", label: "Kills", short: "K", kind: "int", total: "sum" },
  { key: "d", label: "Morts", short: "D", kind: "int", total: "sum" },
  { key: "a", label: "Assists", short: "A", kind: "int", total: "sum" },
];

// liste officielle des agents (API de contenu Riot, version release-13.09)
export const VALORANT_AGENTS = [
  "Astra", "Breach", "Brimstone", "Chamber", "Clove", "Cypher", "Deadlock", "Fade", "Gekko", "Harbor", "Hush", "Iso", "Jett", "KAY/O", "Killjoy",
  "Miks", "Neon", "Omen", "Phoenix", "Raze", "Reyna", "Sage", "Skye", "Sova", "Tejo", "Veto", "Viper", "Vyse", "Waylay", "Yoru",
];

export type GameConfig = {
  id: string;
  name: string;
  /** sigle affiché sur les badges */
  short: string;
  color: string;
  /** noms reconnus dans le champ « Jeu » d'une équipe */
  aliases: readonly string[];
  roles: readonly string[];
  /** pool de maps proposé dans le formulaire (à mettre à jour à chaque rotation) */
  maps: readonly string[];
  /** joueurs nécessaires pour jouer ; null = tous les titulaires de l'équipe */
  rosterSize: number | null | ((details: EventDetails) => number);
  /** sides possibles d'une map ou d'une game, pour le ratio de victoires par side */
  sides: readonly string[];
  /** champs propres au jeu, en plus des champs communs et de ceux du type d'événement */
  fields: readonly FieldDef[];
  /** colonnes de la fiche de stats par joueur */
  stats: readonly StatField[];
  /** ce que joue chaque joueur sur une map (agent, champion…) ; options vides = texte libre */
  pick: { label: string; options: readonly string[] } | null;
  /** colonne qui désigne le MVP d'une map ; « kda » = (K + A) / max(1, D) */
  mvp: string;
};

const FORMATS = ["BO1", "BO3", "BO5", "BO7"] as const;

export const GAMES = [
  {
    id: "valorant",
    name: "Valorant",
    short: "VAL",
    color: "#d4545f",
    aliases: ["valorant", "valo"],
    roles: ["Duelist", "Initiator", "Controller", "Sentinel", "Flex"],
    // maps 5v5 officielles (API de contenu Riot, release-13.09) ; le pool compétitif tourne : garde celles jouées en ce moment
    maps: ["Abyss", "Ascent", "Bind", "Breeze", "Corrode", "Fracture", "Haven", "Icebox", "Lotus", "Pearl", "Split", "Summit", "Sunset"],
    rosterSize: 5,
    sides: ["Attaque", "Défense"],
    fields: [
      { key: "format", label: "Format", kind: "select", options: FORMATS, types: COMPETITIVE_TYPES },
      { key: "veto", label: "Map veto", kind: "toggle", types: COMPETITIVE_TYPES },
      { key: "maps", label: "Maps", kind: "multiselect", types: [...COMPETITIVE_TYPES, "TRAINING", "VOD_REVIEW"] },
    ],
    stats: [
      ...KDA,
      { key: "acs", label: "Average Combat Score", short: "ACS", kind: "int", total: "avg" },
      { key: "adr", label: "Dégâts par round", short: "ADR", kind: "int", total: "avg" },
      { key: "hs", label: "Headshots", short: "HS%", kind: "pct", total: "avg", max: 100 },
      { key: "fb", label: "First bloods", short: "FB", kind: "int", total: "sum" },
    ],
    pick: { label: "Agent", options: VALORANT_AGENTS },
    mvp: "acs",
  },
  {
    id: "lol",
    name: "League of Legends",
    short: "LoL",
    color: "#c3a265",
    aliases: ["league of legends", "lol", "league"],
    roles: ["Top", "Jungle", "Mid", "ADC", "Support"],
    maps: [],
    rosterSize: 5,
    sides: ["Blue", "Red"],
    fields: [
      { key: "side", label: "Side", kind: "select", options: ["Blue Side", "Red Side", "Alterné"], types: COMPETITIVE_TYPES },
      { key: "block", label: "Bloc de scrim", kind: "select", options: ["3 games", "4 games", "5 games"], types: ["SCRIM"] },
      { key: "format", label: "Format", kind: "select", options: FORMATS, types: ["MATCH", "TOURNAMENT"] },
      { key: "fearless", label: "Fearless draft", kind: "toggle", types: COMPETITIVE_TYPES },
    ],
    stats: [
      ...KDA,
      { key: "cs", label: "Creeps tués", short: "CS", kind: "int", total: "avg" },
      { key: "dmg", label: "Dégâts aux champions", short: "DMG", kind: "int", total: "avg", max: 999_999 },
      { key: "vision", label: "Score de vision", short: "VIS", kind: "int", total: "avg" },
    ],
    pick: { label: "Champion", options: [] },
    mvp: "kda",
  },
  {
    id: "cs2",
    name: "Counter-Strike 2",
    short: "CS2",
    color: "#d1923a",
    aliases: ["counter-strike 2", "counter strike 2", "cs2", "cs", "csgo", "counter-strike"],
    roles: ["IGL", "Entry", "AWP", "Support", "Lurker", "Rifler"],
    // Active Duty : vérifie la rotation en cours et ajuste cette liste
    maps: ["Ancient", "Anubis", "Dust2", "Inferno", "Mirage", "Nuke", "Overpass", "Train"],
    rosterSize: 5,
    sides: ["CT", "T"],
    fields: [
      { key: "format", label: "Format", kind: "select", options: FORMATS, types: COMPETITIVE_TYPES },
      { key: "maps", label: "Maps", kind: "multiselect", types: [...COMPETITIVE_TYPES, "TRAINING", "VOD_REVIEW"] },
      { key: "startSide", label: "Side de départ", kind: "select", options: ["CT", "T", "Knife round"], types: COMPETITIVE_TYPES },
      { key: "matchConfig", label: "Config", kind: "select", options: ["MR12", "MR12 + prolongations MR3", "Practice (sans fin de match)"], types: COMPETITIVE_TYPES },
    ],
    stats: [
      ...KDA,
      { key: "adr", label: "Dégâts par round", short: "ADR", kind: "int", total: "avg" },
      { key: "hs", label: "Headshots", short: "HS%", kind: "pct", total: "avg", max: 100 },
      { key: "mvps", label: "MVP de round", short: "MVP", kind: "int", total: "sum" },
    ],
    pick: null,
    mvp: "adr",
  },
  {
    id: "rocketleague",
    name: "Rocket League",
    short: "RL",
    color: "#4b88d6",
    aliases: ["rocket league", "rl", "rocketleague"],
    roles: ["Striker", "Midfield", "Défense", "Flex"],
    maps: [],
    rosterSize: (d) => (d.mode === "2v2" ? 2 : 3),
    sides: [],
    fields: [
      { key: "mode", label: "Mode", kind: "select", options: ["3v3", "2v2"], types: [...COMPETITIVE_TYPES, "TRAINING"] },
      { key: "format", label: "Série", kind: "select", options: ["BO3", "BO5", "BO7"], types: COMPETITIVE_TYPES },
    ],
    stats: [
      { key: "score", label: "Score", short: "PTS", kind: "int", total: "avg", max: 9999 },
      { key: "goals", label: "Buts", short: "B", kind: "int", total: "sum" },
      { key: "assists", label: "Passes", short: "P", kind: "int", total: "sum" },
      { key: "saves", label: "Arrêts", short: "ARR", kind: "int", total: "sum" },
      { key: "shots", label: "Tirs", short: "TIR", kind: "int", total: "sum" },
    ],
    pick: null,
    mvp: "score",
  },
  {
    id: "global",
    name: "Multi-gaming",
    short: "ALL",
    color: "#6b7280",
    aliases: ["multi-gaming", "multigaming", "multi", "global"],
    roles: ["Joueur", "Capitaine", "Coach", "Analyste", "Manager"],
    maps: [],
    rosterSize: null,
    sides: [],
    fields: [],
    stats: [...KDA, { key: "score", label: "Score", short: "PTS", kind: "int", total: "avg", max: 99_999 }],
    pick: { label: "Personnage", options: [] },
    mvp: "kda",
  },
] as const satisfies readonly GameConfig[];

export type GameId = (typeof GAMES)[number]["id"];
export const GLOBAL_GAME: GameConfig = GAMES[GAMES.length - 1];

/** Champs propres au type d'événement, quel que soit le jeu */
export const TYPE_FIELDS: readonly FieldDef[] = [
  { key: "discordContact", label: "Contact Discord adverse", kind: "text", placeholder: "pseudo#0000 ou @pseudo", types: ["SCRIM"] },
  { key: "server", label: "Serveur / lobby", kind: "text", placeholder: "IP, nom du lobby, région…", types: ["SCRIM", "TRAINING"] },
  { key: "serverPassword", label: "Mot de passe du serveur", kind: "secret", types: ["SCRIM", "TRAINING"] },
  { key: "vodUrl", label: "Lien de la VOD", kind: "url", placeholder: "https://youtube.com/…", types: ["VOD_REVIEW"] },
  { key: "boardUrl", label: "Tableau blanc / notes tactiques", kind: "url", placeholder: "Lien du tableau (Miro, Excalidraw…)", types: ["VOD_REVIEW", "MEETING"] },
  { key: "bracketUrl", label: "Bracket", kind: "url", placeholder: "Lien du tournoi", types: ["TOURNAMENT", "MATCH"] },
  { key: "checkIn", label: "Check-in", kind: "time", types: ["TOURNAMENT", "MATCH"] },
  { key: "streams", label: "Streams", kind: "text", placeholder: "Liens séparés par des espaces", types: ["TOURNAMENT", "MATCH"] },
];

export function getGame(id: string | null | undefined): GameConfig {
  return GAMES.find((g) => g.id === id) ?? GLOBAL_GAME;
}

/** Le jeu d'une équipe, déduit du texte libre « Jeu » (« Valo », « CS2 »…) */
export function gameOfTeam(game: string | null | undefined): GameConfig {
  if (!game) return GLOBAL_GAME;
  const g = normalize(game).trim();
  return GAMES.find((c) => (c.aliases as readonly string[]).includes(g)) ?? GLOBAL_GAME;
}

/** Tous les champs du formulaire pour ce jeu et ce type, dans l'ordre d'affichage */
export function fieldsFor(game: GameConfig, type: EventType): FieldDef[] {
  const applies = (f: FieldDef) => !f.types || f.types.includes(type);
  return (
    [...game.fields.filter(applies), ...TYPE_FIELDS.filter(applies)]
      // le choix des maps vient du pool du jeu
      .map((f) => (f.key === "maps" ? { ...f, options: game.maps } : f))
      .filter((f) => f.kind !== "multiselect" || (f.options?.length ?? 0) > 0)
  );
}

/** Garde seulement les champs connus pour ce jeu et ce type, avec des valeurs valides */
export function sanitizeDetails(game: GameConfig, type: EventType, raw: unknown): EventDetails {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: EventDetails = {};
  for (const f of fieldsFor(game, type)) {
    const v = input[f.key];
    if (f.kind === "toggle") {
      if (v === true) out[f.key] = true;
    } else if (f.kind === "multiselect") {
      if (Array.isArray(v)) {
        const picked = f.options!.filter((o) => v.includes(o));
        if (picked.length) out[f.key] = picked;
      }
    } else if (typeof v === "string" && v.trim()) {
      const s = v.trim().slice(0, 500);
      if (f.kind === "select" && !f.options!.includes(s)) continue;
      if (f.kind === "url" && !/^https?:\/\//i.test(s)) continue;
      if (f.kind === "time" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) continue;
      out[f.key] = s;
    }
  }
  return out;
}

/** Nombre de joueurs prêts nécessaire pour que le créneau soit « vert » */
export function requiredPlayers(game: GameConfig, details: EventDetails, starters: number): number {
  const size = typeof game.rosterSize === "function" ? game.rosterSize(details) : game.rosterSize;
  return size ?? Math.max(1, starters);
}

/** Nombre d'équipes par jeu, pour le sélecteur */
export function teamsPerGame(teams: { game: string | null }[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const t of teams) {
    const id = gameOfTeam(t.game).id;
    counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}
