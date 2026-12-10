import { db } from "@/lib/db";

/**
 * Journal des erreurs du site (page /admin) : erreurs du serveur (instrumentation.ts) et des pages dans le navigateur (/api/errors).
 * L'adresse est gardée sans ses paramètres : un lien perso de joueur (?t=…) ne doit pas finir dans le journal.
 */
const KEEP_DAYS = 90;
const MAX_ROWS = 5000;

const cleanPath = (p: string | null | undefined) => (p ? p.split("?")[0].slice(0, 200) : null);

export function logError(e: { kind: "server" | "page"; path?: string | null; message: string; digest?: string | null; detail?: string | null }) {
  try {
    const conn = db();
    const path = cleanPath(e.path);
    const message = (e.message || "Erreur inconnue").slice(0, 500);
    // la même erreur à la même adresse dans la minute : une seule ligne
    const recent = conn
      .prepare("SELECT 1 FROM error_log WHERE kind = ? AND path IS ? AND message = ? AND at >= ? LIMIT 1")
      .get(e.kind, path, message, new Date(Date.now() - 60_000).toISOString());
    if (recent) return;
    conn
      .prepare("INSERT INTO error_log (kind, path, message, digest, detail) VALUES (?, ?, ?, ?, ?)")
      .run(e.kind, path, message, e.digest?.slice(0, 80) ?? null, e.detail?.slice(0, 300) ?? null);
    if (Math.random() < 0.02) {
      conn.prepare("DELETE FROM error_log WHERE at < ?").run(new Date(Date.now() - KEEP_DAYS * 86400e3).toISOString());
      conn.prepare("DELETE FROM error_log WHERE id <= (SELECT max(id) FROM error_log) - ?").run(MAX_ROWS);
    }
  } catch {}
}

export type ErrorRow = { id: number; at: string; kind: string; path: string | null; message: string; digest: string | null; detail: string | null };

export function recentErrors(limit = 50) {
  return db().prepare("SELECT * FROM error_log ORDER BY at DESC LIMIT ?").all(limit) as unknown as ErrorRow[];
}

export function errorCount(days: number) {
  return Number((db().prepare("SELECT count(*) AS n FROM error_log WHERE at >= ?").get(new Date(Date.now() - days * 86400e3).toISOString()) as { n: number }).n);
}

/** Les erreurs des `days` derniers jours (pour compter celles qui ne sont pas corrigées) */
export function errorsSince(days: number) {
  return db()
    .prepare("SELECT at, path, message FROM error_log WHERE at >= ?")
    .all(new Date(Date.now() - days * 86400e3).toISOString()) as unknown as Pick<ErrorRow, "at" | "path" | "message">[];
}
