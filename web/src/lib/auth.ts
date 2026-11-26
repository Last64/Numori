import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { getUser, getWorkspace, touchLogin, type User } from "./accounts";
import { isSiteAdmin, logUsage } from "./usage";

export const SESSION_COOKIE = "planning_session";

function secret() {
  const s = process.env.SESSION_SECRET;
  // en ligne, un secret faible ou absent permettrait de fabriquer de fausses sessions
  if (process.env.NODE_ENV === "production" && (!s || s.length < 32)) {
    throw new Error("SESSION_SECRET manquant ou trop court (32 caractères minimum)");
  }
  return s ?? process.env.MANAGER_PASSWORD ?? "dev-secret";
}

function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

export function checkPassword(password: string) {
  // sans MANAGER_PASSWORD, l'accès de secours est fermé
  const expected = process.env.MANAGER_PASSWORD;
  return !!expected && safeEqual(password, expected);
}

const SESSION_DAYS = 30;

/**
 * Session signée : « u<id>v<version>.<expiration>.<signature> » pour un compte,
 * « <expiration>.<signature> » pour l'accès de secours avec le mot de passe du site (MANAGER_PASSWORD).
 * La version du compte augmente quand on se déconnecte de partout ou qu'on change de mot de passe :
 * les sessions signées avec l'ancienne version ne valent plus rien.
 */
export function createSessionToken(userId?: number, version = 0) {
  const who = userId ? (version ? `u${userId}v${version}.` : `u${userId}.`) : "";
  const payload = `${who}${Date.now() + SESSION_DAYS * 24 * 3600 * 1000}`;
  return `${payload}.${crypto.createHmac("sha256", secret()).update(payload).digest("hex")}`;
}

/** `support` : l'éditeur du site travaille dans l'espace d'un club (mode support, voir getSession) */
export type Session = { kind: "user"; user: User; support?: boolean } | { kind: "site" };

export const SUPPORT_COOKIE = "numori_support";
const SUPPORT_HOURS = 2;

function readSession(token: string | undefined): Session | null {
  const m = token?.match(/^(?:u(\d+)(?:v(\d+))?\.)?(\d+)\.([0-9a-f]{64})$/);
  if (!m || Number(m[3]) < Date.now()) return null;
  const payload = m[1] ? `u${m[1]}${m[2] ? `v${m[2]}` : ""}.${m[3]}` : m[3];
  if (!safeEqual(m[4], crypto.createHmac("sha256", secret()).update(payload).digest("hex"))) return null;
  if (!m[1]) return { kind: "site" };
  // un compte supprimé perd l'accès tout de suite, une session d'une ancienne version aussi
  const user = getUser(Number(m[1]));
  if (!user || (user.session_version ?? 0) !== Number(m[2] ?? 0)) return null;
  return { kind: "user", user };
}

/**
 * Session de la personne connectée, ou null.
 * Mode support : si l'éditeur du site (NUMORI_ADMIN_EMAILS) a ouvert l'espace d'un club depuis /admin, sa session
 * pointe vers cet espace, avec les droits du propriétaire, pendant 2 heures. Chaque modification y est notée au journal.
 */
export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const s = readSession(store.get(SESSION_COOKIE)?.value);
  if (s?.kind !== "user") return s;
  const ws = supportWorkspace(store.get(SUPPORT_COOKIE)?.value);
  if (!ws || !isSiteAdmin(s) || ws === s.user.workspace_id) return s;
  // la route a été appelée pour modifier quelque chose (en-tête posé par proxy.ts) : noté au journal
  const write = (await headers()).get("x-numori-write");
  if (write) logUsage({ ws, actor: "admin", actorId: s.user.id, action: "support", detail: write });
  return { kind: "user", user: { ...s.user, workspace_id: ws, role: "owner" }, support: true };
}

/** Espace ouvert en mode support (cookie signé « support:<id>:<expiration> »), ou null */
function supportWorkspace(token: string | undefined): number | null {
  const m = unsign(token)?.match(/^support:(\d+):(\d+)$/);
  if (!m || Number(m[2]) < Date.now()) return null;
  return getWorkspace(Number(m[1])) ? Number(m[1]) : null;
}

/** Ouvre ou ferme le mode support (l'appelant a vérifié que c'est l'éditeur du site) */
export async function setSupportWorkspace(ws: number | null) {
  const store = await cookies();
  if (ws === null) {
    store.delete(SUPPORT_COOKIE);
    return;
  }
  store.set(SUPPORT_COOKIE, sign(`support:${ws}:${Date.now() + SUPPORT_HOURS * 3600e3}`), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    maxAge: SUPPORT_HOURS * 3600,
    path: "/",
  });
}

/** Le propriétaire gère les accès ; l'accès de secours compte comme propriétaire */
export const isOwner = (s: Session | null) => !!s && (s.kind === "site" || s.user.role === "owner");

/** En mode support, l'éditeur dépanne : pas de suppression ni d'export de l'espace, pas de gestion des accès du staff */
export const inSupport = (s: Session | null) => s?.kind === "user" && !!s.support;
export const supportForbidden = () =>
  Response.json({ error: "Pas en mode support : c'est au propriétaire du club de le faire" }, { status: 403 });

/**
 * Ouvre la session d'un compte (cookie httpOnly, 30 jours).
 * `login: false` quand on renouvelle seulement le cookie (changement de compte, déconnexion des autres appareils) : pas compté comme une connexion.
 */
export async function startSession(userId?: number, { login = true }: { login?: boolean } = {}) {
  const store = await cookies();
  const version = userId ? (getUser(userId)?.session_version ?? 0) : 0;
  store.set(SESSION_COOKIE, createSessionToken(userId, version), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    maxAge: SESSION_DAYS * 24 * 3600,
    path: "/",
  });
  if (userId) touchLogin(userId);
  if (login) logUsage(userId ? { ws: getUser(userId)?.workspace_id ?? null, actor: "staff", actorId: userId, action: "login" } : { ws: 1, actor: "site", action: "login" });
}

/**
 * Lien personnel d'un joueur vers sa grille de dispos (copié par le manager sur le site).
 * Format : <playerId>.<expiration>.<signature> ; il ne donne accès qu'aux dispos de ce joueur.
 */
export function createPlayerToken(playerId: number, days = 90) {
  const payload = `p${playerId}.${Date.now() + days * 24 * 3600 * 1000}`;
  return `${payload}.${crypto.createHmac("sha256", secret()).update(payload).digest("hex")}`;
}

export function verifyPlayerToken(token: string | null | undefined): number | null {
  const m = token?.match(/^p(\d+)\.(\d+)\.([0-9a-f]{64})$/);
  if (!m || Number(m[2]) < Date.now()) return null;
  const expected = crypto.createHmac("sha256", secret()).update(`p${m[1]}.${m[2]}`).digest("hex");
  return safeEqual(m[3], expected) ? Number(m[1]) : null;
}

/**
 * Espace de la personne connectée (staff ou propriétaire), ou null si personne n'est connecté.
 * L'accès de secours (mot de passe du site) ouvre l'espace 1, celui d'origine.
 */
export async function managerWorkspace(): Promise<number | null> {
  const s = await getSession();
  if (!s) return null;
  return s.kind === "user" ? s.user.workspace_id : 1;
}

/** Le bot Discord (clé API) */
export async function isBot() {
  const auth = (await headers()).get("authorization");
  const botKey = process.env.BOT_API_KEY;
  return !!auth?.startsWith("Bearer ") && !!botKey && safeEqual(auth.slice(7), botKey);
}

/** Petite donnée signée (état OAuth le temps d'un aller-retour chez Google ou Discord) */
export function sign(payload: string) {
  return `${Buffer.from(payload).toString("base64url")}.${crypto.createHmac("sha256", secret()).update(payload).digest("base64url")}`;
}
export function unsign(token: string | undefined): string | null {
  const [data, sig] = token?.split(".") ?? [];
  if (!data || !sig) return null;
  const payload = Buffer.from(data, "base64url").toString();
  return safeEqual(sig, crypto.createHmac("sha256", secret()).update(payload).digest("base64url")) ? payload : null;
}

export function unauthorized() {
  return Response.json({ error: "Non autorisé" }, { status: 401 });
}

export function badRequest(error: string) {
  return Response.json({ error }, { status: 400 });
}

export function notFound(what = "Introuvable") {
  return Response.json({ error: what }, { status: 404 });
}
