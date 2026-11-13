/** Module de support : catégories, statuts et urgences des tickets (partagé site / API) */

export const TICKET_CATEGORIES = ["BUG", "ROSTER", "DISPUTE", "FEATURE"] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const TICKET_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const CATEGORY_INFO: Record<TicketCategory, { label: string; hint: string; defaultPriority: TicketPriority }> = {
  BUG: { label: "Bug / Problème technique", hint: "Affichage, glitch, erreur de connexion…", defaultPriority: "MEDIUM" },
  ROSTER: { label: "Urgence roster / Need sub", hint: "Indisponibilité de dernière minute", defaultPriority: "HIGH" },
  DISPUTE: { label: "Litige / Feedback de scrim", hint: "Comportement adverse, annulation, score contesté", defaultPriority: "MEDIUM" },
  FEATURE: { label: "Demande de fonctionnalité", hint: "Une idée pour améliorer le planning", defaultPriority: "LOW" },
};

export const STATUS_INFO: Record<TicketStatus, { label: string; color: string }> = {
  OPEN: { label: "Ouvert", color: "#3b82f6" },
  IN_PROGRESS: { label: "En cours", color: "#cf9440" },
  RESOLVED: { label: "Résolu", color: "#4f9e72" },
  CLOSED: { label: "Fermé", color: "#64748b" },
};

export const PRIORITY_INFO: Record<TicketPriority, { label: string; color: string; rank: number }> = {
  LOW: { label: "Basse", color: "#64748b", rank: 0 },
  MEDIUM: { label: "Moyenne", color: "#3b82f6", rank: 1 },
  HIGH: { label: "Haute", color: "#cf9440", rank: 2 },
  CRITICAL: { label: "Critique", color: "#d0595f", rank: 3 },
};

/** Tickets qui demandent encore une action */
export const ACTIVE_STATUSES: readonly TicketStatus[] = ["OPEN", "IN_PROGRESS"];

export type TicketMessage = { id: number; ticket_id: number; author: string; kind: "comment" | "status"; body: string; created_at: string };

export type Ticket = {
  id: number;
  category: TicketCategory;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  team_id: number | null;
  event_id: number | null;
  reporter: string;
  reporter_discord_id: string | null;
  source: "site" | "discord";
  created_at: string;
  updated_at: string;
  team_name?: string | null;
  event_title?: string | null;
  messages?: TicketMessage[];
};

const inList = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);
export const isCategory = (v: unknown) => inList(TICKET_CATEGORIES, v);
export const isTicketStatus = (v: unknown) => inList(TICKET_STATUSES, v);
export const isPriority = (v: unknown) => inList(TICKET_PRIORITIES, v);
