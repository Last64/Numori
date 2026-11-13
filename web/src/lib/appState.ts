import { db } from "./db";

/** Valeurs techniques persistantes (table app_state) */
export function touchState(key: string, value = new Date().toISOString()) {
  db()
    .prepare("INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
    .run(key, value);
}

export function readState(key: string): string | null {
  const row = db().prepare("SELECT value FROM app_state WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value ?? null;
}
