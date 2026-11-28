import { getUserByEmail, markTotpUsed, normEmail, verifyPassword } from "@/lib/accounts";
import { startSession } from "@/lib/auth";
import { blockedFor, recordFailure, tooMany } from "@/lib/rateLimit";
import { checkTotp } from "@/lib/totp";
import { readJson } from "@/lib/validate";

/**
 * Connexion avec e-mail et mot de passe (mot de passe choisi depuis un lien d'invitation).
 * Avec la double authentification, il faut aussi le code de l'appli : sans code, la réponse dit de le demander (`totp: true`).
 */
export async function POST(req: Request) {
  const wait = await blockedFor("email-password");
  if (wait) return tooMany(wait);
  const body = await readJson(req);
  const email = normEmail(body.email);
  const user = email ? getUserByEmail(email) : null;
  if (!user || typeof body.password !== "string" || !verifyPassword(body.password, user.password_hash)) {
    // même réponse dans tous les cas, et un peu d'attente pour freiner les essais en série
    await recordFailure("email-password");
    await new Promise((r) => setTimeout(r, 400));
    return Response.json({ error: "E-mail ou mot de passe incorrect" }, { status: 401 });
  }
  if (user.totp_secret) {
    if (body.code === undefined || body.code === "") return Response.json({ error: "Entre le code de ton appli d'authentification", totp: true }, { status: 401 });
    const counter = checkTotp(user.totp_secret, body.code, user.totp_last);
    if (counter === null) {
      // les mauvais codes comptent avec les mauvais mots de passe : 10 essais par quart d'heure
      await recordFailure("email-password");
      return Response.json({ error: "Code incorrect ou déjà utilisé : attends le suivant", totp: true }, { status: 401 });
    }
    markTotpUsed(user.id, counter);
  }
  await startSession(user.id);
  return Response.json({ ok: true });
}
