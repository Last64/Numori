import type { NextRequest } from "next/server";
import { bumpSessions, hashPassword, linkProvider, passwordProblem, setName, setPassword, verifyPassword } from "@/lib/accounts";
import { badRequest, getSession, startSession, unauthorized } from "@/lib/auth";
import { isProvider } from "@/lib/oauth";
import { readJson, str } from "@/lib/validate";

/** Mon compte : { name } ou { password, current } (le mot de passe actuel est demandé s'il y en a un) */
export async function PATCH(req: Request) {
  const session = await getSession();
  if (session?.kind !== "user") return unauthorized();
  const me = session.user;
  const body = await readJson(req);
  if (body.name !== undefined) {
    const name = str(body.name);
    if (!name) return badRequest("Le nom ne peut pas être vide");
    setName(me.id, name);
  }
  if (body.password !== undefined) {
    if (me.password_hash && (typeof body.current !== "string" || !verifyPassword(body.current, me.password_hash))) return badRequest("Mot de passe actuel incorrect");
    const problem = passwordProblem(body.password);
    if (problem) return badRequest(problem);
    setPassword(me.id, hashPassword(body.password as string));
    // nouveau mot de passe : les autres appareils sont déconnectés, celui-ci reste connecté
    bumpSessions(me.id);
    await startSession(me.id, { login: false });
  }
  return Response.json({ ok: true });
}

/** Retirer Google ou Discord de son compte (?provider=google) ; il doit rester un autre moyen de se connecter */
export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (session?.kind !== "user") return unauthorized();
  const p = req.nextUrl.searchParams.get("provider");
  if (!isProvider(p)) return badRequest("Service inconnu");
  const me = session.user;
  const others = [me.password_hash, p === "google" ? me.discord_id : me.google_id].filter(Boolean).length;
  if (!others) return badRequest("Garde au moins un moyen de connexion : ajoute un mot de passe ou un autre service d'abord");
  linkProvider(me.id, p, null);
  return Response.json({ ok: true });
}
