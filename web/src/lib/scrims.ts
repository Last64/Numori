import { db } from "./db";
import { gameOfTeam, getGame } from "./games";
import { getTeam } from "./queries";

/**
 * Bourse aux scrims entre les clubs de Numori.
 * Un club publie un créneau libre pour une de ses équipes ; les autres clubs voient les créneaux ouverts de leurs jeux
 * et proposent une équipe. Le club qui a publié choisit : le scrim est ajouté au planning des deux clubs.
 * Ce qu'un autre club voit : nom du club et de l'équipe, jeu, horaire, niveau, format, notes et contact. Jamais les joueurs.
 */

export const MAX_OPEN_OFFERS = 20;

type OfferRow = {
  id: number;
  workspace_id: number;
  team_id: number;
  game: string;
  start_at: string;
  end_at: string;
  level: string | null;
  format: string | null;
  notes: string | null;
  contact: string | null;
  status: "OPEN" | "TAKEN" | "CANCELLED";
  created_at: string;
};
type RequestRow = {
  id: number;
  offer_id: number;
  workspace_id: number;
  team_id: number;
  message: string | null;
  contact: string | null;
  status: "PENDING" | "ACCEPTED" | "DECLINED";
  created_at: string;
};

const clubName = (ws: number) => (db().prepare("SELECT name FROM workspaces WHERE id = ?").get(ws) as { name: string } | undefined)?.name ?? "Club";
const teamName = (id: number) => (db().prepare("SELECT name FROM teams WHERE id = ?").get(id) as { name: string } | undefined)?.name ?? "Équipe";

/** Ce qu'un autre club voit d'une offre */
function publicOffer(o: OfferRow) {
  return {
    id: o.id,
    club: clubName(o.workspace_id),
    team: teamName(o.team_id),
    game: o.game,
    start_at: o.start_at,
    end_at: o.end_at,
    level: o.level,
    format: o.format,
    notes: o.notes,
    contact: o.contact,
  };
}
export type PublicOffer = ReturnType<typeof publicOffer> & { requested: "PENDING" | "ACCEPTED" | "DECLINED" | null };

/** Créneaux ouverts des autres clubs, à venir, pour les jeux de ce club ; avec l'état de sa propre demande */
export function openOffers(ws: number): PublicOffer[] {
  const games = [...new Set((db().prepare("SELECT game FROM teams WHERE workspace_id = ?").all(ws) as { game: string | null }[]).map((t) => gameOfTeam(t.game).id))];
  if (!games.length) return [];
  const rows = db()
    .prepare(
      `SELECT * FROM scrim_offers WHERE status = 'OPEN' AND start_at > ? AND workspace_id != ? AND game IN (${games.map(() => "?").join(",")}) ORDER BY start_at LIMIT 200`,
    )
    .all(new Date().toISOString(), ws, ...games) as unknown as OfferRow[];
  const mine = new Map(
    (db().prepare("SELECT offer_id, status FROM scrim_requests WHERE workspace_id = ?").all(ws) as { offer_id: number; status: RequestRow["status"] }[]).map((r) => [r.offer_id, r.status]),
  );
  return rows.map((o) => ({ ...publicOffer(o), requested: mine.get(o.id) ?? null }));
}

/** Les offres de ce club, avec les équipes qui se sont proposées */
export function myOffers(ws: number) {
  const rows = db()
    .prepare("SELECT * FROM scrim_offers WHERE workspace_id = ? AND (status != 'CANCELLED') AND end_at > ? ORDER BY start_at")
    .all(ws, new Date(Date.now() - 7 * 86400e3).toISOString()) as unknown as OfferRow[];
  return rows.map((o) => ({
    ...o,
    team: teamName(o.team_id),
    requests: (db().prepare("SELECT * FROM scrim_requests WHERE offer_id = ? ORDER BY created_at").all(o.id) as unknown as RequestRow[]).map((r) => ({
      id: r.id,
      club: clubName(r.workspace_id),
      team: teamName(r.team_id),
      message: r.message,
      contact: r.contact,
      status: r.status,
      created_at: r.created_at,
    })),
  }));
}
export type MyOffer = ReturnType<typeof myOffers>[number];

/** Les demandes envoyées par ce club, pour suivre les réponses */
export function myRequests(ws: number) {
  const rows = db()
    .prepare(
      `SELECT r.*, o.start_at, o.end_at, o.game, o.workspace_id AS offer_ws, o.team_id AS offer_team, o.contact AS offer_contact, o.status AS offer_status
       FROM scrim_requests r JOIN scrim_offers o ON o.id = r.offer_id WHERE r.workspace_id = ? AND o.end_at > ? ORDER BY o.start_at`,
    )
    .all(ws, new Date().toISOString()) as unknown as (RequestRow & { start_at: string; end_at: string; game: string; offer_ws: number; offer_team: number; offer_contact: string | null; offer_status: string })[];
  return rows.map((r) => ({
    id: r.id,
    offer_id: r.offer_id,
    club: clubName(r.offer_ws),
    team: teamName(r.offer_team),
    myTeam: teamName(r.team_id),
    game: r.game,
    start_at: r.start_at,
    end_at: r.end_at,
    status: r.status,
    // le contact de l'autre club n'est donné qu'une fois le scrim accepté
    contact: r.status === "ACCEPTED" ? r.offer_contact : null,
  }));
}

export function getOffer(id: number) {
  return (db().prepare("SELECT * FROM scrim_offers WHERE id = ?").get(id) as unknown as OfferRow | undefined) ?? null;
}

export function createOffer(ws: number, o: { team_id: number; start_at: string; end_at: string; level: string | null; format: string | null; notes: string | null; contact: string | null }) {
  const team = getTeam(o.team_id, ws);
  if (!team) return { error: "Équipe introuvable" } as const;
  const open = (db().prepare("SELECT count(*) n FROM scrim_offers WHERE workspace_id = ? AND status = 'OPEN' AND start_at > ?").get(ws, new Date().toISOString()) as { n: number }).n;
  if (open >= MAX_OPEN_OFFERS) return { error: `${MAX_OPEN_OFFERS} créneaux ouverts au maximum` } as const;
  const res = db()
    .prepare("INSERT INTO scrim_offers (workspace_id, team_id, game, start_at, end_at, level, format, notes, contact) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(ws, team.id, gameOfTeam(team.game).id, o.start_at, o.end_at, o.level, o.format, o.notes, o.contact);
  return { id: Number(res.lastInsertRowid) } as const;
}

/** Proposer une de ses équipes sur l'offre d'un autre club (même jeu, créneau encore ouvert et à venir) */
export function requestOffer(ws: number, offerId: number, r: { team_id: number; message: string | null; contact: string | null }) {
  const offer = getOffer(offerId);
  if (!offer || offer.status !== "OPEN" || offer.start_at <= new Date().toISOString()) return { error: "Ce créneau n'est plus disponible" } as const;
  if (offer.workspace_id === ws) return { error: "C'est un créneau de ton club" } as const;
  const team = getTeam(r.team_id, ws);
  if (!team) return { error: "Équipe introuvable" } as const;
  if (gameOfTeam(team.game).id !== offer.game) return { error: `Il faut une équipe ${getGame(offer.game).name}` } as const;
  const res = db()
    .prepare("INSERT INTO scrim_requests (offer_id, workspace_id, team_id, message, contact) VALUES (?, ?, ?, ?, ?) ON CONFLICT (offer_id, team_id) DO NOTHING")
    .run(offerId, ws, team.id, r.message, r.contact);
  if (!res.changes) return { error: "Cette équipe s'est déjà proposée" } as const;
  return { offer, team } as const;
}

/**
 * Accepter une demande : le créneau est pris, les autres demandes sont refusées,
 * et le scrim est ajouté au planning des deux équipes (chacune avec l'autre en adversaire).
 */
export function acceptRequest(ws: number, requestId: number) {
  const req = db().prepare("SELECT * FROM scrim_requests WHERE id = ?").get(requestId) as unknown as RequestRow | undefined;
  const offer = req ? getOffer(req.offer_id) : null;
  if (!req || !offer || offer.workspace_id !== ws) return { error: "Demande introuvable" } as const;
  if (offer.status !== "OPEN" || req.status !== "PENDING") return { error: "Ce créneau est déjà pris" } as const;
  const hostTeam = teamName(offer.team_id);
  const guestTeam = teamName(req.team_id);
  const hostClub = clubName(offer.workspace_id);
  const guestClub = clubName(req.workspace_id);
  const insert = db().prepare("INSERT INTO events (team_id, type, title, start_at, end_at, opponent, location, notes, details) VALUES (?, 'SCRIM', ?, ?, ?, ?, NULL, ?, '{}')");
  const notes = (other: string, contact: string | null) => [`Scrim trouvé sur Numori avec ${other}.`, offer.format && `Format : ${offer.format}.`, contact && `Contact : ${contact}.`].filter(Boolean).join(" ");
  db().exec("BEGIN");
  try {
    db().prepare("UPDATE scrim_offers SET status = 'TAKEN' WHERE id = ?").run(offer.id);
    db().prepare("UPDATE scrim_requests SET status = CASE WHEN id = ? THEN 'ACCEPTED' ELSE 'DECLINED' END WHERE offer_id = ?").run(req.id, offer.id);
    insert.run(offer.team_id, `Scrim vs ${guestTeam}`, offer.start_at, offer.end_at, guestTeam, notes(guestClub, req.contact));
    insert.run(req.team_id, `Scrim vs ${hostTeam}`, offer.start_at, offer.end_at, hostTeam, notes(hostClub, offer.contact));
    db().exec("COMMIT");
  } catch (err) {
    db().exec("ROLLBACK");
    throw err;
  }
  return { offer, req, hostClub, guestTeam, hostTeam } as const;
}

export function declineRequest(ws: number, requestId: number) {
  return db()
    .prepare("UPDATE scrim_requests SET status = 'DECLINED' WHERE id = ? AND status = 'PENDING' AND offer_id IN (SELECT id FROM scrim_offers WHERE workspace_id = ?)")
    .run(requestId, ws).changes > 0;
}

/** Retirer un créneau encore ouvert (un scrim déjà accepté reste au planning des deux clubs) */
export function cancelOffer(ws: number, offerId: number) {
  return db().prepare("UPDATE scrim_offers SET status = 'CANCELLED' WHERE id = ? AND workspace_id = ? AND status = 'OPEN'").run(offerId, ws).changes > 0;
}

/** Retirer sa demande tant qu'elle n'a pas été acceptée */
export function withdrawRequest(ws: number, requestId: number) {
  return db().prepare("DELETE FROM scrim_requests WHERE id = ? AND workspace_id = ? AND status != 'ACCEPTED'").run(requestId, ws).changes > 0;
}
