import { AVAILABILITY, EVENT_TYPES, type AvailabilityStatus, type EventType } from "./constants";

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function str(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length ? t : null;
}

export function isEventType(v: unknown): v is EventType {
  return typeof v === "string" && (EVENT_TYPES as readonly string[]).includes(v);
}

export function isAvailability(v: unknown): v is AvailabilityStatus {
  return typeof v === "string" && (AVAILABILITY as readonly string[]).includes(v);
}

export function isoDate(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Seuls les webhooks Discord sont acceptés : le serveur ne contacte jamais une autre adresse */
export function isDiscordWebhook(v: unknown): v is string {
  return typeof v === "string" && /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(v.trim());
}

/** « Pseudo#TAG » : 3 à 16 caractères, puis 3 à 5 pour le tag */
export function riotId(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const m = v.trim().match(/^(.{3,16})#([^#\s]{3,5})$/u);
  return m ? `${m[1].trim()}#${m[2]}` : null;
}

export function isColor(v: unknown): v is string {
  return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
}
