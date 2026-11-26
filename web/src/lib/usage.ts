import type { Session } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * Journal d'utilisation, pour suivre la bêta depuis la page /admin (réservée à l'éditeur du site).
 * Qui se connecte, quelles pages servent, combien de joueurs répondent. Pas d'adresse IP, pas d'appareil, pas de cookie en plus,
 * aucun service extérieur. Les lignes de plus de 13 mois sont effacées.
 */
/** `admin` : l'éditeur du site (mode support, corrections depuis /admin), jamais compté dans l'activité des clubs */
export type UsageActor = "staff" | "site" | "player" | "bot" | "admin";
export type UsageAction = "login" | "visit" | "answer" | "slots" | "event" | "reminder" | "support" | "fix";

const KEEP_DAYS = 395;

/** Pages de l'espace manager et du joueur qu'on compte (le reste est ignoré) */
export const TRACKED_PAGES = [
  "planning",
  "dispos",
  "equipes",
  "stats",
  "scrims",
  "tournois",
  "adversaires",
  "strats",
  "matchs",
  "support",
  "acces",
  "page-joueur",
  "espace-joueur",
] as const;

export function logUsage(e: { ws: number | null; actor: UsageActor; actorId?: number | null; action: UsageAction; detail?: string | null }) {
  // le journal ne doit jamais faire échouer une requête
  try {
    const conn = db();
    if (e.action === "visit") {
      // une visite par personne, par page et par jour suffit
      const seen = conn
        .prepare("SELECT 1 FROM usage_log WHERE action = 'visit' AND actor = ? AND actor_id IS ? AND detail IS ? AND at >= ? LIMIT 1")
        .get(e.actor, e.actorId ?? null, e.detail ?? null, new Date().toISOString().slice(0, 10));
      if (seen) return;
    }
    if (e.action === "support") {
      // une même requête peut relire la session plusieurs fois : une ligne suffit
      const seen = conn
        .prepare("SELECT 1 FROM usage_log WHERE action = 'support' AND actor_id IS ? AND detail IS ? AND at >= ? LIMIT 1")
        .get(e.actorId ?? null, e.detail ?? null, new Date(Date.now() - 5000).toISOString());
      if (seen) return;
    }
    conn
      .prepare("INSERT INTO usage_log (workspace_id, actor, actor_id, action, detail) VALUES (?, ?, ?, ?, ?)")
      .run(e.ws, e.actor, e.actorId ?? null, e.action, e.detail ?? null);
    if (Math.random() < 0.01) conn.prepare("DELETE FROM usage_log WHERE at < ?").run(daysAgo(KEEP_DAYS));
  } catch {}
}

/** Espace d'un joueur, pour ranger ses actions avec son club */
export function playerWorkspace(playerId: number): number | null {
  const row = db().prepare("SELECT t.workspace_id AS ws FROM players p JOIN teams t ON t.id = p.team_id WHERE p.id = ?").get(playerId) as { ws: number } | undefined;
  return row?.ws ?? null;
}

/** L'éditeur du site : un compte dont l'adresse est dans NUMORI_ADMIN_EMAILS (séparées par des virgules) */
export function isSiteAdmin(session: Session | null) {
  if (session?.kind !== "user") return false;
  const admins = (process.env.NUMORI_ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(session.user.email.toLowerCase());
}

const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 3600 * 1000).toISOString();

type Row = Record<string, unknown>;
const all = (sql: string, ...params: (string | number | null)[]) => db().prepare(sql).all(...params) as Row[];
const one = (sql: string, ...params: (string | number | null)[]) => db().prepare(sql).get(...params) as Row;

/** Tout ce que montre la page /admin */
export function usageReport() {
  const d7 = daysAgo(7);
  const d14 = daysAgo(14);
  const d30 = daysAgo(30);
  const nowIso = new Date().toISOString();

  const totals = {
    clubs: Number(one("SELECT count(*) AS n FROM workspaces").n),
    activeClubs: Number(one("SELECT count(DISTINCT workspace_id) AS n FROM usage_log WHERE at >= ? AND workspace_id IS NOT NULL AND actor NOT IN ('bot', 'admin')", d7).n),
    logins: Number(one("SELECT count(*) AS n FROM usage_log WHERE action = 'login' AND at >= ?", d7).n),
    activePlayers: Number(one("SELECT count(DISTINCT actor_id) AS n FROM usage_log WHERE actor = 'player' AND at >= ?", d7).n),
    answers: Number(one("SELECT count(*) AS n FROM usage_log WHERE action = 'answer' AND at >= ?", d7).n),
    reminders: Number(one("SELECT count(*) AS n FROM usage_log WHERE action = 'reminder' AND at >= ?", d30).n),
  };

  const logins = all(
    `SELECT l.at, l.actor, u.name, u.email, w.name AS club
     FROM usage_log l LEFT JOIN users u ON l.actor = 'staff' AND u.id = l.actor_id LEFT JOIN workspaces w ON w.id = l.workspace_id
     WHERE l.action = 'login' ORDER BY l.at DESC LIMIT 40`,
  ).map((r) => ({ at: String(r.at), site: r.actor === "site", name: (r.name as string | null) ?? null, email: (r.email as string | null) ?? null, club: (r.club as string | null) ?? null }));

  // taux de réponse sur les événements des 30 derniers jours : réponses des convoqués / convoqués
  const players = all("SELECT id, team_id, is_sub FROM players") as { id: number; team_id: number; is_sub: number }[];
  const events = all(
    "SELECT e.id, e.team_id, e.convened, t.workspace_id AS ws FROM events e JOIN teams t ON t.id = e.team_id WHERE e.start_at >= ? AND e.start_at <= ?",
    d30,
    nowIso,
  ) as { id: number; team_id: number; convened: string | null; ws: number }[];
  const answered = new Set(
    (all("SELECT a.event_id, a.player_id FROM availability a JOIN events e ON e.id = a.event_id WHERE e.start_at >= ? AND e.start_at <= ?", d30, nowIso) as {
      event_id: number;
      player_id: number;
    }[]).map((a) => `${a.event_id}:${a.player_id}`),
  );
  const rates = new Map<number, { convened: number; answered: number }>();
  for (const e of events) {
    let ids: number[] = [];
    try {
      ids = e.convened ? (JSON.parse(e.convened) as number[]) : players.filter((p) => p.team_id === e.team_id && !p.is_sub).map((p) => p.id);
    } catch {}
    const r = rates.get(e.ws) ?? { convened: 0, answered: 0 };
    r.convened += ids.length;
    r.answered += ids.filter((id) => answered.has(`${e.id}:${id}`)).length;
    rates.set(e.ws, r);
  }

  const clubs = all(
    `SELECT w.id, w.name, w.created_at,
       (SELECT count(*) FROM teams t WHERE t.workspace_id = w.id) AS teams,
       (SELECT count(*) FROM players p JOIN teams t ON t.id = p.team_id WHERE t.workspace_id = w.id) AS players,
       (SELECT count(*) FROM players p JOIN teams t ON t.id = p.team_id WHERE t.workspace_id = w.id AND p.discord_id IS NOT NULL) AS discord,
       (SELECT count(*) FROM users u WHERE u.workspace_id = w.id) AS staff,
       (SELECT max(at) FROM usage_log l WHERE l.workspace_id = w.id AND l.actor IN ('staff', 'site')) AS last_staff,
       (SELECT max(at) FROM usage_log l WHERE l.workspace_id = w.id AND l.actor = 'player') AS last_player,
       (SELECT count(DISTINCT actor_id) FROM usage_log l WHERE l.workspace_id = w.id AND l.actor = 'player' AND l.at >= ?) AS players7,
       (SELECT count(*) FROM events e JOIN teams t ON t.id = e.team_id WHERE t.workspace_id = w.id AND e.start_at >= ?) AS events30
     FROM workspaces w`,
    d7,
    d30,
  )
    .map((r) => {
      const rate = rates.get(Number(r.id));
      return {
        id: Number(r.id),
        name: String(r.name),
        createdAt: String(r.created_at),
        teams: Number(r.teams),
        players: Number(r.players),
        discord: Number(r.discord),
        staff: Number(r.staff),
        lastStaff: (r.last_staff as string | null) ?? null,
        lastPlayer: (r.last_player as string | null) ?? null,
        players7: Number(r.players7),
        events30: Number(r.events30),
        responseRate: rate && rate.convened ? Math.round((rate.answered / rate.convened) * 100) : null,
      };
    })
    .sort((a, b) => (b.lastStaff ?? b.lastPlayer ?? "").localeCompare(a.lastStaff ?? a.lastPlayer ?? ""));

  const pages = all(
    "SELECT detail AS page, count(*) AS visits, count(DISTINCT actor || ':' || ifnull(actor_id, '')) AS people FROM usage_log WHERE action = 'visit' AND actor != 'admin' AND at >= ? GROUP BY detail ORDER BY visits DESC",
    d30,
  ).map((r) => ({ page: String(r.page), visits: Number(r.visits), people: Number(r.people) }));

  const days = all(
    `SELECT substr(at, 1, 10) AS day,
       sum(actor IN ('staff', 'site')) AS staff,
       sum(actor = 'player') AS players
     FROM usage_log WHERE at >= ? AND actor NOT IN ('bot', 'admin') GROUP BY day ORDER BY day`,
    d14,
  ).map((r) => ({ day: String(r.day), staff: Number(r.staff), players: Number(r.players) }));

  return { totals, logins, clubs, pages, days };
}

export type UsageReport = ReturnType<typeof usageReport>;
