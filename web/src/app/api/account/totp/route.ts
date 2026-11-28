import { disableTotp, enableTotp, getUser, setTotpPending } from "@/lib/accounts";
import { badRequest, getSession, unauthorized } from "@/lib/auth";
import { blockedFor, recordFailure, tooMany } from "@/lib/rateLimit";
import { checkTotp, newTotpSecret, totpUri } from "@/lib/totp";
import { readJson } from "@/lib/validate";

/**
 * Double authentification du compte connecté (connexion par mot de passe) :
 * { action: "start" } prépare un secret et le renvoie pour l'appli ; { action: "enable", code } l'active une fois
 * le premier code vérifié (preuve que l'appli est bien réglée).
 */
export async function POST(req: Request) {
  const session = await getSession();
  if (session?.kind !== "user") return unauthorized();
  const me = getUser(session.user.id)!;
  const body = await readJson(req);
  if (!me.password_hash) return badRequest("Ajoute d'abord un mot de passe : la double authentification protège la connexion par mot de passe");
  if (me.totp_secret) return badRequest("La double authentification est déjà activée");

  if (body.action === "start") {
    const secret = newTotpSecret();
    setTotpPending(me.id, secret);
    return Response.json({ secret, uri: totpUri(secret, me.email) });
  }
  if (body.action === "enable") {
    const wait = await blockedFor("totp");
    if (wait) return tooMany(wait);
    if (!me.totp_pending) return badRequest("Recommence l'activation");
    const counter = checkTotp(me.totp_pending, body.code);
    if (counter === null) {
      await recordFailure("totp");
      return badRequest("Code incorrect : vérifie l'heure du téléphone et entre le code affiché maintenant");
    }
    enableTotp(me.id, me.totp_pending, counter);
    return Response.json({ ok: true });
  }
  return badRequest("Action inconnue");
}

/** Désactiver : { code } du moment, pour qu'une session laissée ouverte ne suffise pas */
export async function DELETE(req: Request) {
  const session = await getSession();
  if (session?.kind !== "user") return unauthorized();
  const me = getUser(session.user.id)!;
  if (!me.totp_secret) return Response.json({ ok: true });
  const wait = await blockedFor("totp");
  if (wait) return tooMany(wait);
  const body = await readJson(req);
  if (checkTotp(me.totp_secret, body.code, me.totp_last) === null) {
    await recordFailure("totp");
    return badRequest("Code incorrect");
  }
  disableTotp(me.id);
  return Response.json({ ok: true });
}
