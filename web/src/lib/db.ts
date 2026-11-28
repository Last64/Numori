import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

import type { EventType } from "./constants";
import { normalize } from "./text";

export * from "./constants";

/** Espace d'un club : chaque inscription crée le sien, et rien n'est partagé entre espaces */
export type Workspace = {
  id: number;
  name: string;
  /** serveur Discord où le club a ajouté le bot (choisi chez Discord, vérifié) */
  discord_guild_id: string | null;
  discord_guild_name: string | null;
  calendar_key: string | null;
  created_at: string;
};

export type Team = {
  id: number;
  workspace_id: number;
  name: string;
  game: string | null;
  color: string;
  discord_channel_id: string | null;
  /** webhook Discord du salon de l'équipe (annonces et appels sub depuis le site) */
  discord_webhook: string | null;
};

export type Player = {
  id: number;
  team_id: number;
  name: string;
  role: string | null;
  discord_id: string | null;
  /** 1 pour un remplaçant */
  is_sub: number;
  /** Riot ID « pseudo#tag », pour importer les stats Valorant */
  riot_id: string | null;
  /** LoL : pool de champions en JSON (lib/boardModel.ts, parsePool) */
  champion_pool: string | null;
};

export type EventRow = {
  id: number;
  team_id: number;
  type: EventType;
  title: string;
  start_at: string;
  end_at: string;
  opponent: string | null;
  location: string | null;
  notes: string | null;
  reminder_sent: number;
  nudge_sent?: number;
  /** JSON : champs propres au jeu et au type (voir lib/games.ts) */
  details: string | null;
  /** JSON : compte-rendu (voir ScrimResult dans lib/models.ts) */
  result: string | null;
  strat: string | null;
  attendance: string | null;
  /** JSON : ids des joueurs convoqués ; null = les titulaires */
  convened: string | null;
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS workspaces (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO workspaces (id, name) SELECT 1, 'Mon club' WHERE NOT EXISTS (SELECT 1 FROM workspaces);

CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL DEFAULT 1 REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  game TEXT,
  color TEXT NOT NULL DEFAULT '#6366f1',
  discord_channel_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT,
  discord_id TEXT
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  opponent TEXT,
  location TEXT,
  notes TEXT,
  reminder_sent INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_events_start ON events(start_at);
CREATE TABLE IF NOT EXISTS availability (
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (event_id, player_id)
);

-- Support : un ticket et son fil (commentaires + changements de statut)
CREATE TABLE IF NOT EXISTS support_tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,              -- BUG | ROSTER | DISPUTE | FEATURE
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'OPEN', -- OPEN | IN_PROGRESS | RESOLVED | CLOSED
  priority TEXT NOT NULL DEFAULT 'MEDIUM', -- LOW | MEDIUM | HIGH | CRITICAL
  team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
  reporter TEXT NOT NULL,              -- « Manager » ou le pseudo Discord
  reporter_discord_id TEXT,
  source TEXT NOT NULL DEFAULT 'site', -- site | discord
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON support_tickets(status, priority);
CREATE TABLE IF NOT EXISTS ticket_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'comment', -- comment | status
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Grille hebdo : un créneau de 30 min (jour 0 = lundi, créneau 0 = 18:00 … 11 = 23:30), heure locale
CREATE TABLE IF NOT EXISTS availability_slots (
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  week_start TEXT NOT NULL,            -- lundi de la semaine, AAAA-MM-JJ
  day INTEGER NOT NULL CHECK (day BETWEEN 0 AND 6),
  slot INTEGER NOT NULL CHECK (slot BETWEEN 0 AND 11),
  status TEXT NOT NULL,                -- YES | MAYBE | NO
  PRIMARY KEY (player_id, week_start, day, slot)
);

-- Petites valeurs techniques (ex. dernier passage du bot, pour la page de statut)
-- tableaux de strat Valorant (carte, agents, utilitaires, dessins), une ou plusieurs étapes
CREATE TABLE IF NOT EXISTS boards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  map TEXT NOT NULL,
  side TEXT NOT NULL DEFAULT 'ATK',
  team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
  pages TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS boards_event ON boards(event_id);

-- tournois : participants et matchs en JSON (voir lib/tournamentModel.ts)
CREATE TABLE IF NOT EXISTS tournaments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  game TEXT NOT NULL,
  format TEXT NOT NULL,
  best_of INTEGER NOT NULL DEFAULT 1,
  team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  starts_on TEXT,
  participants TEXT NOT NULL DEFAULT '[]',
  matches TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- comptes de l'espace manager (Google, Discord ou e-mail et mot de passe), sur invitation
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'staff',  -- owner | staff
  password_hash TEXT,
  google_id TEXT UNIQUE,
  discord_id TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_login_at TEXT
);
CREATE TABLE IF NOT EXISTS invites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'staff',
  token TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at TEXT NOT NULL,
  used_at TEXT
);

CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- notifications sur téléphone ou ordinateur pour le staff (comptes de l'espace)
CREATE TABLE IF NOT EXISTS staff_push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- semaine type : les créneaux habituels d'une équipe (jour 0 = lundi, heure locale « HH:MM »)
CREATE TABLE IF NOT EXISTS week_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  opponent TEXT,
  day INTEGER NOT NULL CHECK (day BETWEEN 0 AND 6),
  start TEXT NOT NULL,
  minutes INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- journal d'utilisation (page /admin, réservée à l'éditeur) : qui se connecte et ce qui sert, sans IP ni appareil, gardé 13 mois
CREATE TABLE IF NOT EXISTS usage_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  workspace_id INTEGER,
  actor TEXT NOT NULL,                 -- staff | site | player | bot
  actor_id INTEGER,                    -- users.id ou players.id
  action TEXT NOT NULL,                -- login | visit | answer | slots | event | reminder
  detail TEXT                          -- page ouverte, réponse donnée, nombre d'événements créés
);
CREATE INDEX IF NOT EXISTS idx_usage_at ON usage_log(at);

-- erreurs du site (serveur et pages dans le navigateur), pour la page /admin ; gardées 90 jours
CREATE TABLE IF NOT EXISTS error_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  kind TEXT NOT NULL,                  -- server | page
  path TEXT,                           -- adresse, sans les paramètres (ils peuvent contenir un lien perso)
  message TEXT NOT NULL,
  digest TEXT,                         -- identifiant Next.js de l'erreur, à chercher dans les journaux du serveur
  detail TEXT                          -- route et contexte
);
CREATE INDEX IF NOT EXISTS idx_errors_at ON error_log(at);

-- notifications sur téléphone : un abonnement par navigateur ou appli installée, lié à un joueur
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

/** Colonnes ajoutées après la première version : on les crée sur les bases existantes */
const ADDED_COLUMNS: [table: string, column: string, definition: string][] = [
  ["teams", "discord_webhook", "TEXT"],
  ["players", "is_sub", "INTEGER NOT NULL DEFAULT 0"],
  ["events", "details", "TEXT"],
  ["events", "result", "TEXT"],
  // JSON : Strat Hub (voir StratHub dans lib/strat.ts)
  ["events", "strat", "TEXT"],
  // JSON : présence réelle notée après l'événement { [playerId]: "PRESENT" | "LATE" | "ABSENT" }
  ["events", "attendance", "TEXT"],
  ["players", "riot_id", "TEXT"],
  // tableaux de strat : jeu, type (carte ou draft LoL) et draft en JSON
  ["boards", "game", "TEXT NOT NULL DEFAULT 'valorant'"],
  ["boards", "kind", "TEXT NOT NULL DEFAULT 'map'"],
  ["boards", "draft", "TEXT"],
  // lien public en lecture seule d'un tournoi
  ["tournaments", "share_token", "TEXT"],
  // joueurs convoqués à un événement (JSON, null = les titulaires)
  ["events", "convened", "TEXT"],
  // espaces : tout ce qui n'est pas rattaché à une équipe porte son espace (les anciennes données vont dans l'espace 1)
  ["boards", "workspace_id", "INTEGER NOT NULL DEFAULT 1"],
  ["tournaments", "workspace_id", "INTEGER NOT NULL DEFAULT 1"],
  ["support_tickets", "workspace_id", "INTEGER NOT NULL DEFAULT 1"],
  ["users", "workspace_id", "INTEGER NOT NULL DEFAULT 1"],
  ["invites", "workspace_id", "INTEGER NOT NULL DEFAULT 1"],
  ["workspaces", "discord_guild_id", "TEXT"],
  ["workspaces", "discord_guild_name", "TEXT"],
  ["users", "session_version", "INTEGER NOT NULL DEFAULT 0"],
  // double authentification (appli à codes) : secret actif, secret en cours d activation, dernier code accepté (jamais réutilisé)
  ["users", "totp_secret", "TEXT"],
  ["users", "totp_pending", "TEXT"],
  ["users", "totp_last", "INTEGER NOT NULL DEFAULT 0"],
  // lien d'abonnement à l'agenda du club (secret, régénérable)
  ["workspaces", "calendar_key", "TEXT"],
  // page publique du club (/club/<adresse>) : null = pas de page ; public_roster = afficher les pseudos des joueurs
  ["workspaces", "public_slug", "TEXT"],
  ["workspaces", "public_roster", "INTEGER NOT NULL DEFAULT 0"],
  // lien d'équipe (/equipe/<jeton>) : un seul lien posté dans le salon, chaque joueur choisit son pseudo
  ["teams", "join_token", "TEXT"],
  // alerte « lineup incomplète » déjà envoyée au staff pour cet événement
  ["events", "lineup_alert_sent", "INTEGER NOT NULL DEFAULT 0"],
  // relance de la veille aux joueurs sans réponse déjà faite (lib/nudges.ts)
  ["events", "nudge_sent", "INTEGER NOT NULL DEFAULT 0"],
  // LoL : pool de champions du joueur (JSON), pour préparer les drafts
  ["players", "champion_pool", "TEXT"],
];

/**
 * Les noms d'équipe étaient uniques sur tout le site ; ils ne le sont plus que dans un espace.
 * SQLite ne sait pas retirer une contrainte : on recrée la table (clés étrangères coupées le temps de la copie).
 */
function migrateTeams(conn: DatabaseSync) {
  const cols = conn.prepare("PRAGMA table_info(teams)").all() as { name: string }[];
  if (cols.some((c) => c.name === "workspace_id")) return;
  const keep = cols.map((c) => c.name).join(", ");
  conn.exec("PRAGMA foreign_keys = OFF");
  conn.exec("BEGIN");
  try {
    conn.exec(`CREATE TABLE teams_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workspace_id INTEGER NOT NULL DEFAULT 1 REFERENCES workspaces(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      game TEXT,
      color TEXT NOT NULL DEFAULT '#6366f1',
      discord_channel_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      discord_webhook TEXT
    )`);
    conn.exec(`INSERT INTO teams_new (${keep}) SELECT ${keep} FROM teams`);
    conn.exec("DROP TABLE teams");
    conn.exec("ALTER TABLE teams_new RENAME TO teams");
    conn.exec("COMMIT");
  } catch (err) {
    conn.exec("ROLLBACK");
    throw err;
  } finally {
    conn.exec("PRAGMA foreign_keys = ON");
  }
}

function migrate(conn: DatabaseSync) {
  migrateTeams(conn);
  for (const [table, column, definition] of ADDED_COLUMNS) {
    const cols = conn.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    if (!cols.some((c) => c.name === column)) conn.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
  conn.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_teams_ws_name ON teams(workspace_id, name);
    CREATE INDEX IF NOT EXISTS idx_boards_ws ON boards(workspace_id);
    CREATE INDEX IF NOT EXISTS idx_tournaments_ws ON tournaments(workspace_id);
    CREATE INDEX IF NOT EXISTS idx_tickets_ws ON support_tickets(workspace_id);
    CREATE INDEX IF NOT EXISTS idx_users_ws ON users(workspace_id);
    -- les recherches les plus fréquentes : joueurs d'une équipe, événements d'une équipe sur une période, réponses d'un joueur
    CREATE INDEX IF NOT EXISTS idx_players_team ON players(team_id);
    CREATE INDEX IF NOT EXISTS idx_events_team_start ON events(team_id, start_at);
    CREATE INDEX IF NOT EXISTS idx_availability_player ON availability(player_id);
    CREATE INDEX IF NOT EXISTS idx_invites_ws ON invites(workspace_id);
    -- fiches adversaires : ce que le staff note sur une équipe adverse (le bilan vient des événements)
    CREATE TABLE IF NOT EXISTS opponents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      name_key TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      players TEXT NOT NULL DEFAULT '[]',
      link TEXT,
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      UNIQUE (workspace_id, name_key)
    );
    -- bourse aux scrims entre clubs : un club publie un créneau, les autres proposent une équipe
    CREATE TABLE IF NOT EXISTS scrim_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      game TEXT NOT NULL,
      start_at TEXT NOT NULL,
      end_at TEXT NOT NULL,
      level TEXT,
      format TEXT,
      notes TEXT,
      contact TEXT,
      status TEXT NOT NULL DEFAULT 'OPEN',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX IF NOT EXISTS idx_scrim_offers_open ON scrim_offers(status, game, start_at);
    CREATE INDEX IF NOT EXISTS idx_scrim_offers_ws ON scrim_offers(workspace_id);
    CREATE TABLE IF NOT EXISTS scrim_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      offer_id INTEGER NOT NULL REFERENCES scrim_offers(id) ON DELETE CASCADE,
      workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      message TEXT,
      contact TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      UNIQUE (offer_id, team_id)
    );
    CREATE INDEX IF NOT EXISTS idx_scrim_requests_ws ON scrim_requests(workspace_id);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_workspaces_slug ON workspaces(public_slug);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_teams_join ON teams(join_token);
  `);
  // VOD review : vidéos déposées par le staff (fichier dans <dossier de la base>/vods, effacé au bout de 30 jours)
  // et remarques horodatées, qui peuvent mentionner des joueurs (prévenus par le bot et une notification)
  conn.exec(`
    CREATE TABLE IF NOT EXISTS vods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      file TEXT NOT NULL UNIQUE,
      mime TEXT NOT NULL,
      size INTEGER NOT NULL,
      received INTEGER NOT NULL DEFAULT 0,
      ready INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      expires_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_vods_ws ON vods(workspace_id);
    CREATE TABLE IF NOT EXISTS vod_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vod_id INTEGER NOT NULL REFERENCES vods(id) ON DELETE CASCADE,
      at REAL NOT NULL,
      text TEXT NOT NULL,
      author TEXT NOT NULL,
      mentions TEXT NOT NULL DEFAULT '[]',
      discord_sent INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX IF NOT EXISTS idx_vod_notes_vod ON vod_notes(vod_id, at);
  `);
}

const globalForDb = globalThis as unknown as { __planningDb?: DatabaseSync };

export function db(): DatabaseSync {
  if (!globalForDb.__planningDb) {
    const file = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "planning.db");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const conn = new DatabaseSync(file);
    // WAL + synchronous NORMAL : écritures rapides et sûres en cas de coupure ; un peu de cache en mémoire ; attente au lieu d'erreur si la base est occupée
    conn.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA cache_size = -16000; PRAGMA temp_store = MEMORY;");
    conn.exec(SCHEMA);
    migrate(conn);
    // pour la recherche sans accents : norm(title) LIKE '%equipe%'
    conn.function("norm", { deterministic: true }, (v) => (typeof v === "string" ? normalize(v) : v));
    globalForDb.__planningDb = conn;
  }
  return globalForDb.__planningDb;
}
