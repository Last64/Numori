import type { NextRequest } from "next/server";
import { badRequest, unauthorized, verifyPlayerToken } from "@/lib/auth";
import { isPushSub, isSubscribed, publicKey, subscribe, unsubscribe } from "@/lib/push";
import { readJson } from "@/lib/validate";

/** Notifications d'un joueur (lien perso ?t=) : clé publique et état de l'abonnement de cet appareil */
export async function GET(req: NextRequest) {
  const playerId = verifyPlayerToken(req.nextUrl.searchParams.get("t"));
  if (!playerId) return unauthorized();
  const endpoint = req.nextUrl.searchParams.get("endpoint");
  return Response.json({ publicKey: publicKey(), subscribed: !!endpoint && isSubscribed(endpoint, playerId) });
}

/** Active les notifications sur cet appareil : { t, subscription } */
export async function POST(req: Request) {
  const body = await readJson(req);
  const playerId = verifyPlayerToken(body.t as string);
  if (!playerId) return unauthorized();
  if (!isPushSub(body.subscription)) return badRequest("Abonnement invalide");
  subscribe(playerId, body.subscription);
  return Response.json({ ok: true });
}

/** Coupe les notifications sur cet appareil : { t, endpoint } */
export async function DELETE(req: Request) {
  const body = await readJson(req);
  if (!verifyPlayerToken(body.t as string)) return unauthorized();
  if (typeof body.endpoint !== "string") return badRequest("Appareil inconnu");
  unsubscribe(body.endpoint);
  return Response.json({ ok: true });
}
