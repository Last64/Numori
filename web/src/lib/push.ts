import webpush from "web-push";
import { readState, touchState } from "./appState";
import { db } from "./db";
import { getTeam, type EventWithDetails } from "./queries";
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

/** Envoie à tous les appareils des joueurs ; les abonnements expirés sont supprimés */
export async function notifyPlayers(playerIds: number[], msg: Message) {
  if (!playerIds.length) return 0;
  const rows = db()
    .prepare(`SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE player_id IN (${playerIds.map(() => "?").join(",")})`)
    .all(...playerIds) as { endpoint: string; p256dh: string; auth: string }[];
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
        if (code === 404 || code === 410) unsubscribe(r.endpoint);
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
