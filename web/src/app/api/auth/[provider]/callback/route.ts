import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import {
  createUser,
  getInviteByEmail,
  getInviteByToken,
  getUser,
  getUserByEmail,
  getUserByProvider,
  linkProvider,
  markInviteUsed,
  signUp,
} from "@/lib/accounts";
import { startSession, unsign } from "@/lib/auth";
import { SITE_URL } from "@/lib/siteUrl";
import { OAUTH_COOKIE, fetchProfile, isProvider } from "@/lib/oauth";

type State = { state: string; verifier: string; provider: string; mode: "login" | "link"; invite: string | null; uid: number | null };

/**
 * Retour de Google ou Discord :
 * - ce compte Google ou Discord est déjà relié à un utilisateur : on entre ;
 * - son adresse e-mail (vérifiée) est celle d'un utilisateur : on relie et on entre ;
 * - une invitation (lien ou adresse) : on rejoint l'espace de celui qui invite ;
 * - sinon, inscription : un nouvel espace pour son club, dont on est propriétaire.
 * Une adresse non vérifiée ne crée et ne relie jamais de compte.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/auth/[provider]/callback">) {
  const provider = (await ctx.params).provider;
  // adresse publique du site : derrière Caddy, req.url vaut https://0.0.0.0:3000
  const to = (path: string) => Response.redirect(new URL(path, SITE_URL), 302);
  const store = await cookies();
  const raw = unsign(store.get(OAUTH_COOKIE)?.value);
  store.delete({ name: OAUTH_COOKIE, path: "/api/auth" });
  if (!isProvider(provider) || !raw) return to("/login?erreur=expire");
  const st = JSON.parse(raw) as State;
  const sp = req.nextUrl.searchParams;
  if (st.provider !== provider || sp.get("state") !== st.state) return to("/login?erreur=expire");
  if (sp.get("error") || !sp.get("code")) return to(st.mode === "link" ? "/acces" : "/login?erreur=annule");

  let profile;
  try {
    profile = await fetchProfile(provider, sp.get("code")!, st.verifier);
  } catch {
    return to("/login?erreur=service");
  }

  // ajouter Google ou Discord à son compte (page Accès)
  if (st.mode === "link") {
    const me = st.uid ? getUser(st.uid) : null;
    if (!me) return to("/login?erreur=session");
    const owner = getUserByProvider(provider, profile.id);
    if (owner && owner.id !== me.id) return to(`/acces?erreur=deja-relie`);
    linkProvider(me.id, provider, profile.id);
    return to("/acces?ok=relie");
  }

  let user = getUserByProvider(provider, profile.id);
  const verifiedEmail = profile.emailVerified ? profile.email : null;
  if (!user && verifiedEmail) {
    user = getUserByEmail(verifiedEmail);
    if (user) linkProvider(user.id, provider, profile.id);
  }
  let welcome = false;
  if (!user) {
    const invite = getInviteByToken(st.invite) ?? (verifiedEmail ? getInviteByEmail(verifiedEmail) : null);
    if (invite) {
      // l'adresse de l'invitation fait foi ; si un compte l'utilise déjà, on le relie
      user = getUserByEmail(invite.email);
      if (user) linkProvider(user.id, provider, profile.id);
      else user = createUser({ workspace_id: invite.workspace_id, email: invite.email, name: profile.name, role: invite.role, [`${provider}_id`]: profile.id });
      markInviteUsed(invite.id);
    } else {
      if (!verifiedEmail) return to("/login?erreur=email");
      user = signUp({ email: verifiedEmail, name: profile.name, [`${provider}_id`]: profile.id });
      welcome = true;
    }
  }
  await startSession(user.id);
  return to(welcome ? "/equipes?nouvelle=1&bienvenue=1" : "/planning");
}
