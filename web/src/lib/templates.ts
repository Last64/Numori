import { db } from "./db";
import { isEventType } from "./validate";

/** Un créneau de la semaine type d'une équipe ; les dates réelles sont calculées par le navigateur (heure locale du club) */
export type WeekTemplate = { id: number; team_id: number; type: string; title: string; opponent: string | null; day: number; start: string; minutes: number };

export function listTemplates(ws: number): WeekTemplate[] {
  return db()
    .prepare(
      `SELECT w.id, w.team_id, w.type, w.title, w.opponent, w.day, w.start, w.minutes FROM week_templates w JOIN teams t ON t.id = w.team_id
       WHERE t.workspace_id = ? ORDER BY w.day, w.start, t.name`,
    )
    .all(ws) as unknown as WeekTemplate[];
}

/** Valide un créneau reçu du navigateur ; null s'il est incorrect */
export function sanitizeTemplate(v: unknown): Omit<WeekTemplate, "id"> | null {
  const t = v as Record<string, unknown>;
  const day = Number(t?.day);
  const minutes = Math.round(Number(t?.minutes));
  const title = typeof t?.title === "string" ? t.title.trim().slice(0, 80) : "";
  if (!Number.isInteger(Number(t?.team_id)) || !isEventType(t?.type) || !title) return null;
  if (!Number.isInteger(day) || day < 0 || day > 6) return null;
  if (typeof t?.start !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(t.start)) return null;
  if (!Number.isFinite(minutes) || minutes < 15 || minutes > 12 * 60) return null;
  const opponent = typeof t?.opponent === "string" && t.opponent.trim() ? t.opponent.trim().slice(0, 60) : null;
  return { team_id: Number(t.team_id), type: t.type as string, title, opponent, day, start: t.start, minutes };
}

export function insertTemplate(t: Omit<WeekTemplate, "id">) {
  return Number(
    db()
      .prepare("INSERT INTO week_templates (team_id, type, title, opponent, day, start, minutes) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(t.team_id, t.type, t.title, t.opponent, t.day, t.start, t.minutes).lastInsertRowid,
  );
}
