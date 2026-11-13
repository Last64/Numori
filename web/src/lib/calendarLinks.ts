import crypto from "node:crypto";
import { db } from "./db";
import { SITE_URL } from "./siteUrl";

/**
 * Liens d'abonnement à un agenda (Google Agenda, téléphone) : ils se mettent à jour tout seuls.
 * - club : « <espace>-<clé> », clé aléatoire gardée dans l'espace, régénérable pour couper les anciens liens ;
 * - joueur : « p<id>-<signature> », l'agenda de son équipe, sans date d'expiration.
 */
const secret = () => process.env.SESSION_SECRET ?? process.env.MANAGER_PASSWORD ?? "dev-secret";
const hmac = (s: string) => crypto.createHmac("sha256", secret()).update(s).digest("hex").slice(0, 32);

export function clubCalendarKey(ws: number, regenerate = false) {
  const row = db().prepare("SELECT calendar_key FROM workspaces WHERE id = ?").get(ws) as { calendar_key: string | null } | undefined;
  if (row?.calendar_key && !regenerate) return row.calendar_key;
  const key = crypto.randomBytes(18).toString("base64url");
  db().prepare("UPDATE workspaces SET calendar_key = ? WHERE id = ?").run(key, ws);
  return key;
}

export const clubCalendarUrl = (ws: number, regenerate = false) => `${SITE_URL}/api/agenda/${ws}-${clubCalendarKey(ws, regenerate)}`;

/** Espace correspondant à un lien de club, ou null */
export function clubFromToken(token: string): number | null {
  const m = token.replace(/\.ics$/, "").match(/^(\d+)-([A-Za-z0-9_-]{20,40})$/);
  if (!m) return null;
  const row = db().prepare("SELECT calendar_key FROM workspaces WHERE id = ?").get(Number(m[1])) as { calendar_key: string | null } | undefined;
  return row?.calendar_key && crypto.timingSafeEqual(Buffer.from(row.calendar_key.padEnd(40)), Buffer.from(m[2].padEnd(40))) ? Number(m[1]) : null;
}

export const playerCalendarUrl = (playerId: number) => `${SITE_URL}/api/agenda/joueur/p${playerId}-${hmac(`cal:p${playerId}`)}`;

export function playerFromCalendarToken(token: string): number | null {
  const m = token.replace(/\.ics$/, "").match(/^p(\d+)-([0-9a-f]{32})$/);
  if (!m) return null;
  const expected = hmac(`cal:p${m[1]}`);
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(m[2])) ? Number(m[1]) : null;
}
