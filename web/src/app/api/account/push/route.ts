import type { NextRequest } from "next/server";
import { badRequest, getSession, unauthorized } from "@/lib/auth";
import { isPushSub, isStaffSubscribed, publicKey, subscribeStaff, unsubscribeStaff } from "@/lib/push";
import { readJson } from "@/lib/validate";

/** Notifications du staff sur cet appareil : clé publique et état de l'abonnement (?endpoint=) */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (session?.kind !== "user") return unauthorized();
  const endpoint = req.nextUrl.searchParams.get("endpoint");
  return Response.json({ publicKey: publicKey(), subscribed: !!endpoint && isStaffSubscribed(endpoint, session.user.id) });
}

/** Activer : { subscription } */
export async function POST(req: Request) {
  const session = await getSession();
  if (session?.kind !== "user") return unauthorized();
  const body = await readJson(req);
  if (!isPushSub(body.subscription)) return badRequest("Abonnement invalide");
  subscribeStaff(session.user.id, body.subscription);
  return Response.json({ ok: true });
}

/** Couper : { endpoint } */
export async function DELETE(req: Request) {
  const session = await getSession();
  if (session?.kind !== "user") return unauthorized();
  const body = await readJson(req);
  if (typeof body.endpoint !== "string") return badRequest("Appareil inconnu");
  unsubscribeStaff(body.endpoint, session.user.id);
  return Response.json({ ok: true });
}
