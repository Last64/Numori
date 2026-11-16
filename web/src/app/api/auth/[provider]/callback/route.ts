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
  setWorkspaceGuild,
  signUp,
} from "@/lib/accounts";
import { createPlayerToken, sign, startSession, unsign, verifyPlayerToken } from "@/lib/auth";
import { db, type Player } from "@/lib/db";
import { startPlayerSession } from "@/lib/playerSpace";
import { blockedFor, recordFailure } from "@/lib/rateLimit";
import { SITE_URL } from "@/lib/siteUrl";
import { OAUTH_COOKIE, discordBotGuild, fetchProfile, isProvider, type OAuthMode } from "@/lib/oauth";

type State = {
  state: string;
  verifier: string;
  provider: string;
  mode: OAuthMode;
  invite: string | null;
  uid: number | null;
  ws?: number | null;
  pt?: string | null;
};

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
  const cancelled = sp.get("error") || !sp.get("code");

  // ajout du bot : on garde le serveur choisi par le staff (Discord le confirme à l'échange du code)
  if (st.mode === "bot") {
    if (cancelled || !st.ws) return to("/equipes?discord=annule");
    try {
      setWorkspaceGuild(st.ws, await discordBotGuild(sp.get("code")!));
    } catch {
      return to("/equipes?discord=erreur");
    }
    return to("/equipes?discord=ok");
  }

  // joueur : relier son compte Discord depuis sa page perso
  if (st.mode === "player") {
    const back = (q: string) => to(`/mes-dispos?t=${encodeURIComponent(st.pt ?? "")}&discord=${q}`);
    const playerId = verifyPlayerToken(st.pt);
    if (!playerId) return to("/mes-dispos");
    if (cancelled) return back("annule");
    try {
      const me = await fetchProfile(provider, sp.get("code")!, st.verifier);
      db().prepare("UPDATE players SET discord_id = ? WHERE id = ?").run(me.id, playerId);
      return back("ok");
    } catch {
      return back("erreur");
    }
  }

  // espace joueur : connexion avec Discord, sans mot de passe ; la page montre les équipes où ce compte est inscrit
  if (st.mode === "playerlogin") {
    if (cancelled) return to("/joueur?discord=annule");
    try {
      const me = await fetchProfile(provider, sp.get("code")!, st.verifier);
      await startPlayerSession(me.id);
      return to("/joueur");
    } catch {
      return to("/joueur?discord=erreur");
    }
  }

  // joueur : retrouver son lien perso (un lien neuf par équipe où ce compte Discord est relié)
  if (st.mode === "recover") {
    if (cancelled) return to("/mes-dispos?discord=annule");
    try {
      const me = await fetchProfile(provider, sp.get("code")!, st.verifier);
      const players = db()
        .prepare("SELECT p.id, p.name, t.name AS team FROM players p JOIN teams t ON t.id = p.team_id WHERE p.discord_id = ? ORDER BY t.name")
        .all(me.id) as unknown as (Pick<Player, "id" | "name"> & { team: string })[];
      if (!players.length) return to("/mes-dispos?discord=inconnu");
      if (players.length === 1) return to(`/mes-dispos?t=${createPlayerToken(players[0].id)}`);
      const list = players.map((p) => ({ team: p.team, name: p.name, t: createPlayerToken(p.id) }));
      return to(`/mes-dispos?choix=${encodeURIComponent(sign(JSON.stringify(list)))}`);
    } catch {
      return to("/mes-dispos?discord=erreur");
    }
  }

  if (cancelled) return to(st.mode === "link" ? "/acces" : "/login?erreur=annule");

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
      // pas plus de 5 nouveaux espaces par heure depuis la même adresse IP
      if (await blockedFor("signup", 5)) return to("/login?erreur=trop");
      await recordFailure("signup", 3600_000);
      user = signUp({ email: verifiedEmail, name: profile.name, [`${provider}_id`]: profile.id });
      welcome = true;
    }
  }
  await startSession(user.id);
  return to(welcome ? "/equipes?nouvelle=1&bienvenue=1" : "/planning");
}
