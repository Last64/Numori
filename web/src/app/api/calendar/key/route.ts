import { connection } from "next/server";
import { managerWorkspace, unauthorized } from "@/lib/auth";
import { clubCalendarUrl } from "@/lib/calendarLinks";

/** Lien d'abonnement à l'agenda du club */
export async function GET() {
  await connection();
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return Response.json({ url: clubCalendarUrl(ws) });
}

/** Nouveau lien : l'ancien cesse de marcher (s'il a été partagé par erreur) */
export async function POST() {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return Response.json({ url: clubCalendarUrl(ws, true) });
}
