import { db } from "./db";
import { getGame } from "./games";
import { sanitizeResult } from "./models";
import { getEvent } from "./queries";
import { advance, allowsDraw, getTournament, saveMatches, type TMatch, type Tournament } from "./tournaments";

/**
 * Résultats synchronisés entre le planning et les tournois, pour les matchs de notre équipe mis au planning
 * (TMatch.event_id) :
 * - un score saisi sur la page du match, ou importé depuis Valorant, remplit le tournoi ;
 * - un score saisi dans le tournoi remplit le match du planning s'il n'a pas déjà son propre compte-rendu.
 * Chaque sens écrit directement dans l'autre table : pas d'aller-retour possible.
 */

const SOURCE = "tournament";

/** Les tournois dont un match pointe vers cet événement (recherche dans le JSON, sans relire tous les tournois) */
function tournamentsWithEvent(eventId: number): Tournament[] {
  const needle = `"event_id":${eventId}`;
  return (
    db()
      .prepare("SELECT id FROM tournaments WHERE instr(matches, ?) > 0 OR instr(matches, ?) > 0")
      .all(needle + ",", needle + "}") as unknown as { id: number }[]
  ).flatMap((r) => getTournament(r.id, null) ?? []);
}

/** Après l'enregistrement du résultat d'un événement du planning */
export function syncTournamentFromEvent(eventId: number) {
  const event = getEvent(eventId, null);
  if (!event?.result) return;
  for (const t of tournamentsWithEvent(eventId)) {
    const m = t.matches.find((x) => x.event_id === eventId);
    const ours = t.participants.find((p) => p.ours);
    if (!m || !ours || !m.a || !m.b) continue;
    const us = event.result.scoreUs;
    const them = event.result.scoreThem;
    if (!allowsDraw(t, m) && us === them) continue; // une égalité ne qualifie personne
    const [sa, sb] = m.a === ours.id ? [us, them] : [them, us];
    if (m.sa === sa && m.sb === sb) continue;
    m.sa = sa;
    m.sb = sb;
    const matches = advance(t);
    saveMatches(t.id, matches);
    // un match plus loin dans le tableau a pu être remis à zéro
    for (const x of matches) if (x.event_id && x.event_id !== eventId) syncEventFromTournament({ ...t, matches }, x);
  }
}

/** Après la saisie d'un score dans un tournoi */
export function syncEventFromTournament(t: Tournament, m: TMatch) {
  if (!m.event_id) return;
  const event = getEvent(m.event_id, null);
  const ours = t.participants.find((p) => p.ours);
  if (!event || !ours) return;
  // un compte-rendu saisi ou importé sur la page du match reste prioritaire
  if (event.result && event.result.source !== SOURCE) return;
  let result = null;
  if (m.sa !== null && m.sb !== null) {
    const [us, them] = m.a === ours.id ? [m.sa, m.sb] : [m.sb, m.sa];
    result = sanitizeResult({ scoreUs: us, scoreThem: them, maps: [], source: SOURCE }, getGame(t.game), null);
  }
  db().prepare("UPDATE events SET result = ? WHERE id = ?").run(result && JSON.stringify(result), event.id);
}
