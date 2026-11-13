import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { getSession, sign } from "@/lib/auth";
import { SITE_URL } from "@/lib/siteUrl";
import { OAUTH_COOKIE, authorizeUrl, isProvider, pkce, providerConfigured } from "@/lib/oauth";

/**
 * Départ vers Google ou Discord.
 * ?mode=login (par défaut) ou ?mode=link (ajouter ce moyen de connexion à son compte) ; ?invite=<jeton> depuis une invitation.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/auth/[provider]/start">) {
  const provider = (await ctx.params).provider;
  const back = (q: string) => Response.redirect(new URL(`/login?erreur=${q}`, SITE_URL), 302);
  if (!isProvider(provider) || !providerConfigured(provider)) return back("service");
  const sp = req.nextUrl.searchParams;
  const mode = sp.get("mode") === "link" ? "link" : "login";
  const session = await getSession();
  if (mode === "link" && session?.kind !== "user") return back("session");

  const state = crypto.randomBytes(16).toString("base64url");
  const { verifier, challenge } = pkce();
  const payload = JSON.stringify({ state, verifier, provider, mode, invite: sp.get("invite") ?? null, uid: session?.kind === "user" ? session.user.id : null });
  (await cookies()).set(OAUTH_COOKIE, sign(payload), { httpOnly: true, sameSite: "lax", maxAge: 600, path: "/api/auth" });
  return Response.redirect(authorizeUrl(provider, state, challenge), 302);
}
