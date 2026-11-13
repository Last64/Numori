import { getUserByEmail, normEmail, verifyPassword } from "@/lib/accounts";
import { startSession } from "@/lib/auth";
import { blockedFor, recordFailure, tooMany } from "@/lib/rateLimit";
import { readJson } from "@/lib/validate";

/** Connexion avec e-mail et mot de passe (mot de passe choisi depuis un lien d'invitation) */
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
  await startSession(user.id);
  return Response.json({ ok: true });
}
