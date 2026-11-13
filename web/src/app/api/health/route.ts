import { connection } from "next/server";
import { readState } from "@/lib/appState";
import { db } from "@/lib/db";

/**
 * État du site pour la surveillance (UptimeRobot ou autre) : 200 et « ok » si la base répond, 503 sinon.
 * Indique aussi si le bot Discord est passé dans les 5 dernières minutes. Rien de privé.
 */
export async function GET() {
  await connection();
  let database = false;
  try {
    db().prepare("SELECT 1").get();
    database = true;
  } catch {}
  const seen = readState("bot_last_seen");
  const bot = !!seen && Date.now() - new Date(seen).getTime() < 5 * 60_000;
  return Response.json({ status: database ? "ok" : "erreur", database, bot }, { status: database ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
