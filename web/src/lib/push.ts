import webpush from "web-push";
import { readState, touchState } from "./appState";
import { db } from "./db";
import { getGame } from "./games";
import { rosterStatus } from "./models";
import { getEvent, getTeam, type EventWithDetails } from "./queries";
import { SITE_URL } from "./siteUrl";

/**
 * Notifications sur téléphone (Web Push) pour les joueurs : convocations et rappels avant un événement.
 * Les clés VAPID sont créées au premier besoin et gardées dans la base : rien à configurer.
 */
function keys() {
  let pub = process.env.VAPID_PUBLIC_KEY ?? readState("vapid_public");
  let priv = process.env.VAPID_PRIVATE_KEY ?? readState("vapid_private");
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    touchState("vapid_public", k.publicKey);
    touchState("vapid_private", k.privateKey);
    pub = k.publicKey;
    priv = k.privateKey;
  }
  return { pub, priv };
}

export const publicKey = () => keys().pub;

export type PushSub = { endpoint: string; keys: { p256dh: string; auth: string } };

export function isPushSub(v: unknown): v is PushSub {
  const s = v as PushSub;
  return (
    typeof s?.endpoint === "string" &&
    /^https:\/\//.test(s.endpoint) &&
    s.endpoint.length < 1000 &&
    typeof s.keys?.p256dh === "string" &&
    typeof s.keys?.auth === "string" &&
    s.keys.p256dh.length < 200 &&
    s.keys.auth.length < 100
  );
}

export function subscribe(playerId: number, sub: PushSub) {
  db()
    .prepare(
      `INSERT INTO push_subscriptions (endpoint, p256dh, auth, player_id) VALUES (?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, player_id = excluded.player_id`,
    )
    .run(sub.endpoint, sub.keys.p256dh, sub.keys.auth, playerId);
}

export function unsubscribe(endpoint: string) {
  db().prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").run(endpoint);
}

export function isSubscribed(endpoint: string, playerId: number) {
  return !!db().prepare("SELECT 1 FROM push_subscriptions WHERE endpoint = ? AND player_id = ?").get(endpoint, playerId);
}

type Message = { title: string; body: string; url?: string; tag?: string };

type Row = { endpoint: string; p256dh: string; auth: string };

/** Envoie à tous les appareils des joueurs ; les abonnements expirés sont supprimés */
export async function notifyPlayers(playerIds: number[], msg: Message) {
  if (!playerIds.length) return 0;
  const rows = db()
    .prepare(`SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE player_id IN (${playerIds.map(() => "?").join(",")})`)
    .all(...playerIds) as Row[];
  return send(rows, msg, unsubscribe);
}

/** Envoie au staff de l'espace (comptes qui ont activé les notifications) */
export async function notifyStaff(ws: number, msg: Message) {
  const rows = db()
    .prepare("SELECT s.endpoint, s.p256dh, s.auth FROM staff_push_subscriptions s JOIN users u ON u.id = s.user_id WHERE u.workspace_id = ?")
    .all(ws) as Row[];
  return send(rows, { ...msg, url: msg.url ?? "/planning" }, (endpoint) => db().prepare("DELETE FROM staff_push_subscriptions WHERE endpoint = ?").run(endpoint));
}

export function subscribeStaff(userId: number, sub: PushSub) {
  db()
    .prepare(
      `INSERT INTO staff_push_subscriptions (endpoint, p256dh, auth, user_id) VALUES (?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, user_id = excluded.user_id`,
    )
    .run(sub.endpoint, sub.keys.p256dh, sub.keys.auth, userId);
}
export const unsubscribeStaff = (endpoint: string, userId: number) => db().prepare("DELETE FROM staff_push_subscriptions WHERE endpoint = ? AND user_id = ?").run(endpoint, userId);
export const isStaffSubscribed = (endpoint: string, userId: number) => !!db().prepare("SELECT 1 FROM staff_push_subscriptions WHERE endpoint = ? AND user_id = ?").get(endpoint, userId);

async function send(rows: Row[], msg: Message, drop: (endpoint: string) => unknown) {
  if (!rows.length) return 0;
  const { pub, priv } = keys();
  // l'adresse de contact demandée par les services de notification : celle du site
  webpush.setVapidDetails(SITE_URL.startsWith("https://") ? SITE_URL : "mailto:contact@numori.invalid", pub, priv);
  const payload = JSON.stringify({ ...msg, url: msg.url ?? "/app" });
  let sent = 0;
  await Promise.all(
    rows.map(async (r) => {
      try {
        await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, payload, { TTL: 6 * 3600 });
        sent++;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) drop(r.endpoint);
        else console.error("Notification :", (err as Error).message);
      }
    }),
  );
  return sent;
}

/** Joueurs convoqués : la liste choisie, sinon les titulaires */
export function calledPlayers(event: Pick<EventWithDetails, "team_id" | "convened">) {
  const team = getTeam(event.team_id, null);
  if (!team) return [];
  return team.players.filter((p) => (event.convened ? event.convened.includes(p.id) : !p.is_sub)).map((p) => p.id);
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: process.env.TIMEZONE ?? "Europe/Paris" });

/** Après la création ou la modification d'un événement ; ne bloque jamais l'enregistrement */
export async function notifyConvocation(event: EventWithDetails, playerIds: number[], kind: "new" | "moved", count = 1) {
  if (new Date(event.start_at).getTime() < Date.now()) return;
  const extra = count > 1 ? ` (et ${count - 1} autre${count > 2 ? "s" : ""} séance${count > 2 ? "s" : ""})` : "";
  await notifyPlayers(playerIds, {
    title: kind === "new" ? `Convoqué : ${event.title}` : `Horaire modifié : ${event.title}`,
    body: `${when(event.start_at)}${extra}. Donne ta réponse dans Numori.`,
    tag: `event-${event.id}`,
  }).catch((err) => console.error("Notification :", (err as Error).message));
}

export async function notifyReminder(event: EventWithDetails) {
  const pending = new Set(event.pending.map((p) => p.player_id));
  const ids = calledPlayers(event);
  await Promise.all([
    notifyPlayers(
      ids.filter((id) => pending.has(id)),
      { title: `Bientôt : ${event.title}`, body: `${when(event.start_at)}. Tu n'as pas encore répondu.`, tag: `event-${event.id}` },
    ),
    notifyPlayers(
      ids.filter((id) => !pending.has(id)),
      { title: `Bientôt : ${event.title}`, body: when(event.start_at), tag: `event-${event.id}` },
    ),
  ]).catch((err) => console.error("Notification :", (err as Error).message));
}

/** Un joueur se déclare absent (ou seulement remplaçant) pour un événement à venir : le staff est prévenu */
export async function notifyStaffAbsence(event: EventWithDetails, playerName: string, status: string) {
  const team = getTeam(event.team_id, null);
  if (!team || new Date(event.start_at).getTime() < Date.now()) return;
  const label = status === "NO" ? "absent" : "seulement remplaçant";
  await notifyStaff(team.workspace_id, {
    title: `${playerName} : ${label}`,
    body: `${event.title} (${team.name}), ${when(event.start_at)}`,
    url: `/matchs/${event.id}`,
    tag: `absence-${event.id}`,
  }).catch((err) => console.error("Notification :", (err as Error).message));
}

/** Lineup incomplète à l'approche d'un match ou d'un scrim : une seule alerte par événement */
export async function notifyLineupAlerts(hours = 3) {
  const now = Date.now();
  const rows = db()
    .prepare(
      `SELECT id FROM events WHERE lineup_alert_sent = 0 AND type IN ('MATCH', 'TOURNAMENT', 'SCRIM') AND start_at > ? AND start_at <= ?`,
    )
    .all(new Date(now).toISOString(), new Date(now + hours * 3600_000).toISOString()) as { id: number }[];
  for (const { id } of rows) {
    const event = getEvent(id, null);
    const team = event ? getTeam(event.team_id, null) : null;
    db().prepare("UPDATE events SET lineup_alert_sent = 1 WHERE id = ?").run(id);
    if (!event || !team || !team.players.length) continue;
    const roster = rosterStatus(getGame(event.game), event.details, team.players, event.availability);
    if (roster.complete) continue;
    await notifyStaff(team.workspace_id, {
      title: `Lineup incomplète : ${event.title}`,
      body: `${roster.ready}/${roster.required} joueurs prêts pour ${team.name}, ${when(event.start_at)}.`,
      url: `/matchs/${event.id}`,
      tag: `lineup-${event.id}`,
    }).catch((err) => console.error("Notification :", (err as Error).message));
  }
}
