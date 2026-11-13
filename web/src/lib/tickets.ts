import { db } from "./db";
import { normalize } from "./text";
import { ACTIVE_STATUSES, PRIORITY_INFO, STATUS_INFO, type Ticket, type TicketMessage, type TicketPriority, type TicketStatus } from "./support";

const now = () => new Date().toISOString();

export type TicketFilters = { status?: TicketStatus[]; category?: string; priority?: TicketPriority[]; teamId?: number; q?: string };

/** Tickets actifs d'abord, puis par urgence décroissante, puis les plus récents */
export function listTickets(ws: number, f: TicketFilters = {}): Ticket[] {
  const where: string[] = ["t.workspace_id = ?"];
  const params: (string | number)[] = [ws];
  if (f.status?.length) {
    where.push(`t.status IN (${f.status.map(() => "?").join(",")})`);
    params.push(...f.status);
  }
  if (f.priority?.length) {
    where.push(`t.priority IN (${f.priority.map(() => "?").join(",")})`);
    params.push(...f.priority);
  }
  if (f.category) {
    where.push("t.category = ?");
    params.push(f.category);
  }
  if (f.teamId) {
    where.push("t.team_id = ?");
    params.push(f.teamId);
  }
  if (f.q?.trim()) {
    where.push("norm(t.title || ' ' || t.description || ' ' || t.reporter) LIKE ?");
    params.push(`%${normalize(f.q.trim()).replace(/[%_]/g, "")}%`);
  }
  return db()
    .prepare(
      `SELECT t.*, tm.name AS team_name, e.title AS event_title
       FROM support_tickets t LEFT JOIN teams tm ON tm.id = t.team_id LEFT JOIN events e ON e.id = t.event_id
       WHERE ${where.join(" AND ")}
       ORDER BY t.status IN (${ACTIVE_STATUSES.map(() => "?").join(",")}) DESC,
         CASE t.priority WHEN 'CRITICAL' THEN 3 WHEN 'HIGH' THEN 2 WHEN 'MEDIUM' THEN 1 ELSE 0 END DESC,
         t.updated_at DESC
       LIMIT 200`,
    )
    .all(...params, ...ACTIVE_STATUSES) as unknown as Ticket[];
}

export function getTicket(id: number, ws: number): Ticket | null {
  const t = db()
    .prepare(
      `SELECT t.*, tm.name AS team_name, e.title AS event_title
       FROM support_tickets t LEFT JOIN teams tm ON tm.id = t.team_id LEFT JOIN events e ON e.id = t.event_id WHERE t.id = ? AND t.workspace_id = ?`,
    )
    .get(id, ws) as unknown as Ticket | undefined;
  if (!t) return null;
  const messages = db().prepare("SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY id").all(id) as unknown as TicketMessage[];
  return { ...t, messages };
}

/** Compteurs pour le badge du bouton Support */
export function ticketCounts(ws: number) {
  const rows = db().prepare("SELECT status, priority, count(*) AS n FROM support_tickets WHERE workspace_id = ? GROUP BY status, priority").all(ws) as {
    status: TicketStatus;
    priority: TicketPriority;
    n: number;
  }[];
  const active = rows.filter((r) => ACTIVE_STATUSES.includes(r.status));
  return {
    active: active.reduce((s, r) => s + r.n, 0),
    urgent: active.filter((r) => r.priority === "HIGH" || r.priority === "CRITICAL").reduce((s, r) => s + r.n, 0),
  };
}

export function createTicket(ws: number, t: Omit<Ticket, "id" | "status" | "created_at" | "updated_at" | "messages" | "team_name" | "event_title">) {
  const res = db()
    .prepare(
      `INSERT INTO support_tickets (workspace_id, category, title, description, priority, team_id, event_id, reporter, reporter_discord_id, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(ws, t.category, t.title, t.description, t.priority, t.team_id, t.event_id, t.reporter, t.reporter_discord_id, t.source);
  return getTicket(Number(res.lastInsertRowid), ws)!;
}

export function addMessage(ticketId: number, author: string, body: string, kind: "comment" | "status" = "comment") {
  db().prepare("INSERT INTO ticket_messages (ticket_id, author, kind, body) VALUES (?, ?, ?, ?)").run(ticketId, author, kind, body);
  db().prepare("UPDATE support_tickets SET updated_at = ? WHERE id = ?").run(now(), ticketId);
}

/** Met à jour un ticket ; un changement de statut ou d'urgence laisse une trace dans le fil */
export function updateTicket(id: number, ws: number, patch: Partial<Pick<Ticket, "status" | "priority" | "title" | "description">>, author: string) {
  const t = getTicket(id, ws);
  if (!t) return null;
  const next = { ...t, ...patch };
  db()
    .prepare("UPDATE support_tickets SET status = ?, priority = ?, title = ?, description = ?, updated_at = ? WHERE id = ?")
    .run(next.status, next.priority, next.title, next.description, now(), id);
  if (patch.status && patch.status !== t.status) addMessage(id, author, `Statut : ${STATUS_INFO[t.status].label} → ${STATUS_INFO[patch.status].label}`, "status");
  if (patch.priority && patch.priority !== t.priority) addMessage(id, author, `Urgence : ${PRIORITY_INFO[t.priority].label} → ${PRIORITY_INFO[patch.priority].label}`, "status");
  return getTicket(id, ws);
}
