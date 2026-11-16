import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { getSession, managerWorkspace, sign, verifyPlayerToken } from "@/lib/auth";
import { SITE_URL } from "@/lib/siteUrl";
import { OAUTH_COOKIE, authorizeUrl, isOAuthMode, isProvider, pkce, providerConfigured, type OAuthMode } from "@/lib/oauth";

/**
 * Départ vers Google ou Discord. ?mode= (voir OAuthMode) :
 * - login (par défaut), avec ?invite=<jeton> depuis une invitation ; link : ajouter ce moyen de connexion à son compte ;
 * - player (?t=<lien perso>) : un joueur relie son Discord ; recover : un joueur retrouve son lien ;
 * - bot : le staff ajoute le bot Numori au serveur Discord de son club.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/auth/[provider]/start">) {
  const provider = (await ctx.params).provider;
  const back = (path: string) => Response.redirect(new URL(path, SITE_URL), 302);
  if (!isProvider(provider) || !providerConfigured(provider)) return back("/login?erreur=service");
  const sp = req.nextUrl.searchParams;
  const requested = sp.get("mode");
  const mode: OAuthMode = isOAuthMode(requested) ? requested : "login";
  // les modes joueur et bot n'existent que chez Discord
  if (provider !== "discord" && (mode === "player" || mode === "recover" || mode === "bot" || mode === "playerlogin")) return back("/login?erreur=service");

  const session = await getSession();
  if (mode === "link" && session?.kind !== "user") return back("/login?erreur=session");
  let ws: number | null = null;
  if (mode === "bot") {
    ws = await managerWorkspace();
    if (!ws) return back("/login?erreur=session");
  }
  const playerToken = mode === "player" ? sp.get("t") : null;
  if (mode === "player" && !verifyPlayerToken(playerToken)) return back("/mes-dispos");

  const state = crypto.randomBytes(16).toString("base64url");
  const { verifier, challenge } = pkce();
  const payload = JSON.stringify({
    state,
    verifier,
    provider,
    mode,
    invite: sp.get("invite") ?? null,
    uid: session?.kind === "user" ? session.user.id : null,
    ws,
    pt: playerToken,
  });
  (await cookies()).set(OAUTH_COOKIE, sign(payload), { httpOnly: true, sameSite: "lax", maxAge: 600, path: "/api/auth" });
  return Response.redirect(authorizeUrl(provider, state, challenge, mode), 302);
}
