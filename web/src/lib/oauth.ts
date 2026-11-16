import crypto from "node:crypto";
import { SITE_URL } from "./siteUrl";

/**
 * Connexion avec Google ou Discord (OAuth 2, code d'autorisation).
 * Identifiants à créer chez chaque service, puis à mettre dans web/.env.local :
 * GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET, DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET.
 * Adresse de retour à déclarer : <PUBLIC_URL>/api/auth/<google|discord>/callback
 */

/** Cookie temporaire (10 min) qui garde l'état de la connexion en cours */
export const OAUTH_COOKIE = "planning_oauth";

export type Provider = "google" | "discord";
export const isProvider = (v: unknown): v is Provider => v === "google" || v === "discord";
export const PROVIDER_LABEL: Record<Provider, string> = { google: "Google", discord: "Discord" };

export type OAuthProfile = { id: string; email: string | null; emailVerified: boolean; name: string };

const env = (p: Provider) => ({
  id: process.env[p === "google" ? "GOOGLE_CLIENT_ID" : "DISCORD_CLIENT_ID"],
  secret: process.env[p === "google" ? "GOOGLE_CLIENT_SECRET" : "DISCORD_CLIENT_SECRET"],
});

/** Seuls les services dont les identifiants sont renseignés apparaissent sur la page de connexion */
export const providerConfigured = (p: Provider) => !!env(p).id && !!env(p).secret;
export const redirectUri = (p: Provider) => `${SITE_URL}/api/auth/${p}/callback`;

/** Vérificateur PKCE et son empreinte (Google) */
export function pkce() {
  const verifier = crypto.randomBytes(32).toString("base64url");
  return { verifier, challenge: crypto.createHash("sha256").update(verifier).digest("base64url") };
}

/**
 * Pourquoi on passe par Google ou Discord :
 * - login / link : se connecter, ou ajouter ce moyen de connexion à son compte ;
 * - player : un joueur relie son compte Discord depuis sa page perso (pour recevoir les pings) ;
 * - recover : un joueur retrouve son lien perso grâce à son compte Discord ;
 * - bot : le staff ajoute le bot Numori à son serveur (Discord renvoie le serveur choisi).
 */
export type OAuthMode = "login" | "link" | "player" | "recover" | "bot" | "playerlogin";
export const isOAuthMode = (v: unknown): v is OAuthMode => v === "login" || v === "link" || v === "player" || v === "recover" || v === "bot" || v === "playerlogin";

/** Voir les salons, envoyer des messages et des embeds */
export const BOT_PERMISSIONS = 1024 + 2048 + 16384;

export function authorizeUrl(p: Provider, state: string, challenge: string, mode: OAuthMode = "login") {
  const { id } = env(p);
  if (p === "google") {
    return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: id!,
      redirect_uri: redirectUri(p),
      response_type: "code",
      scope: "openid email profile",
      state,
      code_challenge: challenge,
      code_challenge_method: "S256",
      prompt: "select_account",
    })}`;
  }
  const params: Record<string, string> = {
    client_id: id!,
    redirect_uri: redirectUri(p),
    response_type: "code",
    // un joueur n'a besoin que de son identifiant ; l'adresse e-mail sert seulement aux comptes
    scope: mode === "bot" ? "bot" : mode === "player" || mode === "recover" || mode === "playerlogin" ? "identify" : "identify email",
    state,
  };
  if (mode === "bot") params.permissions = String(BOT_PERMISSIONS);
  else params.prompt = "none";
  return `https://discord.com/oauth2/authorize?${new URLSearchParams(params)}`;
}

/** Ajout du bot : Discord renvoie le serveur où il vient d'être ajouté (vérifié en échangeant le code) */
export async function discordBotGuild(code: string): Promise<{ id: string; name: string }> {
  const { id, secret } = env("discord");
  const form = new URLSearchParams({ client_id: id!, client_secret: secret!, code, grant_type: "authorization_code", redirect_uri: redirectUri("discord") });
  const tok = await fetch("https://discord.com/api/oauth2/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form, signal: AbortSignal.timeout(10_000) });
  if (!tok.ok) throw new Error(`Discord a refusé l'ajout du bot (${tok.status})`);
  const data = (await tok.json()) as { guild?: { id?: string; name?: string } };
  if (!data.guild?.id) throw new Error("Discord n'a pas indiqué le serveur");
  return { id: String(data.guild.id), name: String(data.guild.name ?? "Serveur Discord") };
}

/** Échange le code contre un jeton, puis lit le profil (identifiant, e-mail, nom) */
export async function fetchProfile(p: Provider, code: string, verifier: string): Promise<OAuthProfile> {
  const { id, secret } = env(p);
  const tokenUrl = p === "google" ? "https://oauth2.googleapis.com/token" : "https://discord.com/api/oauth2/token";
  const form = new URLSearchParams({ client_id: id!, client_secret: secret!, code, grant_type: "authorization_code", redirect_uri: redirectUri(p) });
  if (p === "google") form.set("code_verifier", verifier);
  const tok = await fetch(tokenUrl, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form, signal: AbortSignal.timeout(10_000) });
  if (!tok.ok) throw new Error(`${PROVIDER_LABEL[p]} a refusé la connexion (${tok.status})`);
  const { access_token } = (await tok.json()) as { access_token?: string };
  if (!access_token) throw new Error(`${PROVIDER_LABEL[p]} n'a pas renvoyé de jeton`);

  const meUrl = p === "google" ? "https://openidconnect.googleapis.com/v1/userinfo" : "https://discord.com/api/users/@me";
  const me = await fetch(meUrl, { headers: { authorization: `Bearer ${access_token}` }, signal: AbortSignal.timeout(10_000) });
  if (!me.ok) throw new Error(`Profil ${PROVIDER_LABEL[p]} illisible (${me.status})`);
  const d = (await me.json()) as Record<string, unknown>;
  if (p === "google") {
    return { id: String(d.sub), email: typeof d.email === "string" ? d.email.toLowerCase() : null, emailVerified: d.email_verified === true, name: String(d.name ?? d.email ?? "Google") };
  }
  return {
    id: String(d.id),
    email: typeof d.email === "string" ? d.email.toLowerCase() : null,
    emailVerified: d.verified === true,
    name: String(d.global_name ?? d.username ?? "Discord"),
  };
}
