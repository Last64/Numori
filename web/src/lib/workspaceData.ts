import { db } from "./db";

/**
 * Toutes les données d'un espace de club : pour l'export (droit d'accès et de portabilité)
 * et pour la suppression complète. Rien d'un autre espace n'est lu ni effacé.
 */
const teamIds = (ws: number) => (db().prepare("SELECT id FROM teams WHERE workspace_id = ?").all(ws) as { id: number }[]).map((t) => t.id);
const inList = (ids: number[]) => (ids.length ? ids.join(",") : "-1");

export function exportWorkspace(ws: number) {
  const q = (sql: string, ...p: (number | string)[]) => db().prepare(sql).all(...p);
  const teams = teamIds(ws);
  const players = (q(`SELECT id FROM players WHERE team_id IN (${inList(teams)})`) as { id: number }[]).map((p) => p.id);
  const events = (q(`SELECT id FROM events WHERE team_id IN (${inList(teams)})`) as { id: number }[]).map((e) => e.id);
  const tickets = (q("SELECT id FROM support_tickets WHERE workspace_id = ?", ws) as { id: number }[]).map((t) => t.id);
  return {
    exported_at: new Date().toISOString(),
    workspace: db().prepare("SELECT id, name, discord_guild_name, created_at FROM workspaces WHERE id = ?").get(ws),
    // ni mot de passe chiffré ni identifiant de connexion : seulement ce qui décrit la personne
    members: q("SELECT id, email, name, role, created_at, last_login_at, google_id IS NOT NULL AS google, discord_id IS NOT NULL AS discord FROM users WHERE workspace_id = ?", ws),
    teams: q(`SELECT * FROM teams WHERE id IN (${inList(teams)})`),
    players: q(`SELECT * FROM players WHERE id IN (${inList(players)})`),
    events: q(`SELECT * FROM events WHERE id IN (${inList(events)})`),
    availability: q(`SELECT * FROM availability WHERE event_id IN (${inList(events)})`),
    weekly_availability: q(`SELECT * FROM availability_slots WHERE player_id IN (${inList(players)})`),
    week_templates: q(`SELECT * FROM week_templates WHERE team_id IN (${inList(teams)})`),
    strat_boards: q("SELECT * FROM boards WHERE workspace_id = ?", ws),
    tournaments: q("SELECT * FROM tournaments WHERE workspace_id = ?", ws),
    opponents: q("SELECT * FROM opponents WHERE workspace_id = ?", ws),
    scrim_offers: q("SELECT * FROM scrim_offers WHERE workspace_id = ?", ws),
    scrim_requests: q("SELECT * FROM scrim_requests WHERE workspace_id = ?", ws),
    support_tickets: q("SELECT * FROM support_tickets WHERE workspace_id = ?", ws),
    ticket_messages: q(`SELECT * FROM ticket_messages WHERE ticket_id IN (${inList(tickets)})`),
    // VOD review : la liste et les remarques (les vidéos elles-mêmes restent sur le serveur, 30 jours)
    vods: q("SELECT id, team_id, title, mime, size, created_by, created_at, expires_at FROM vods WHERE workspace_id = ?", ws),
    vod_notes: q("SELECT n.* FROM vod_notes n JOIN vods v ON v.id = n.vod_id WHERE v.workspace_id = ?", ws),
  };
}

/** Efface l'espace et tout ce qui lui appartient (équipes, joueurs, planning, dispos, strats, tournois, tickets, comptes) */
export function deleteWorkspace(ws: number) {
  db().exec("BEGIN");
  try {
    // les équipes emportent joueurs, événements, réponses, créneaux, semaine type et notifications des joueurs
    db().prepare("DELETE FROM teams WHERE workspace_id = ?").run(ws);
    for (const table of ["scrim_requests", "scrim_offers", "boards", "tournaments", "opponents", "support_tickets", "invites", "users"]) {
      db().prepare(`DELETE FROM ${table} WHERE workspace_id = ?`).run(ws);
    }
    db().prepare("DELETE FROM workspaces WHERE id = ?").run(ws);
    db().exec("COMMIT");
  } catch (err) {
    db().exec("ROLLBACK");
    throw err;
  }
}
