import { checkPassword, startSession } from "@/lib/auth";
import { blockedFor, recordFailure, tooMany } from "@/lib/rateLimit";
import { readJson } from "@/lib/validate";

/** Accès de secours : le mot de passe du site (MANAGER_PASSWORD), avec les droits du propriétaire */
export async function POST(req: Request) {
  const wait = await blockedFor("site-password");
  if (wait) return tooMany(wait);
  const body = await readJson(req);
  if (typeof body.password !== "string" || !checkPassword(body.password)) {
    await recordFailure("site-password");
    return Response.json({ error: "Mot de passe incorrect" }, { status: 401 });
  }
  await startSession();
  return Response.json({ ok: true });
}
