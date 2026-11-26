import { db } from "./db";
import { notifyPlayers } from "./push";
import { getEvent, pendingNudges, type EventWithDetails } from "./queries";

/**
 * Relance de la veille : environ 24 h avant un événement, les joueurs convoqués qui n'ont pas répondu
 * sont mentionnés dans le salon Discord de l'équipe (par le bot) et reçoivent une notification.
 * Le rappel d'une heure avant reste en plus. Une seule relance par événement (events.nudge_sent).
 */
export const NUDGE_HOURS = 24;
/** sous ce délai, le rappel d'une heure avant suffit */
const MIN_HOURS = 3;

/**
 * Valeur de nudge_sent pour un événement créé ou déplacé maintenant : s'il commence dans moins de 25 h,
 * les joueurs viennent d'être convoqués, une relance juste après serait de trop.
 */
export const nudgeFlagFor = (startIso: string) => (new Date(startIso).getTime() < Date.now() + (NUDGE_HOURS + 1) * 3600_000 ? 1 : 0);

/** Événements à relancer maintenant (entre 3 h et 24 h avant le début, relance pas encore faite) */
export function dueNudges(): EventWithDetails[] {
  const now = Date.now();
  return pendingNudges(new Date(now + MIN_HOURS * 3600_000), new Date(now + NUDGE_HOURS * 3600_000));
}

/** Marque la relance comme faite ; true si c'est cet appel qui l'a marquée (pas de double envoi) */
export const markNudged = (id: number) => db().prepare("UPDATE events SET nudge_sent = 1 WHERE id = ? AND nudge_sent = 0").run(id).changes > 0;

const when = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { weekday: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

/** Notification aux joueurs convoqués qui n'ont toujours pas répondu (relu au moment d'envoyer) */
export async function notifyNudge(id: number) {
  const event = getEvent(id, null);
  if (!event?.pending.length) return;
  await notifyPlayers(
    event.pending.map((p) => p.player_id),
    { title: `Tu viens ? ${event.title}`, body: `${when(event.start_at)}. Tu n'as pas encore répondu.`, tag: `event-${event.id}` },
  ).catch((err) => console.error("Notification :", (err as Error).message));
}
