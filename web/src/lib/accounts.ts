import crypto from "node:crypto";
import { db, type Workspace } from "./db";

/**
 * Comptes et espaces :
 * - chaque inscription (Google ou Discord) crée un espace pour son club, dont elle est propriétaire ;
 * - le propriétaire (owner) gère les accès de son espace, le staff a accès à tout le reste ;
 * - une invitation fait entrer une adresse e-mail dans l'espace de celui qui invite : on entre ensuite
 *   avec Google, Discord ou un mot de passe choisi depuis le lien d'invitation.
 * Un compte appartient à un seul espace.
 */

import type { Invite, PublicUser, Role, User } from "./accountModel";
export * from "./accountModel";

const INVITE_DAYS = 7;
const now = () => new Date().toISOString();
export const normEmail = (v: unknown) => (typeof v === "string" && /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(v.trim()) ? v.trim().toLowerCase() : null);

export function toPublic(u: User): PublicUser {
  const { password_hash, google_id, discord_id, session_version: _v, totp_secret, totp_pending: _p, totp_last: _l, ...rest } = u;
  void _v;
  void _p;
  void _l;
  return { ...rest, has_password: !!password_hash, google: !!google_id, discord: !!discord_id, totp: !!totp_secret };
}

// ---------- mots de passe (scrypt, sel aléatoire) ----------

export function hashPassword(password: string) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt:${salt.toString("base64")}:${hash.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string | null) {
  const [kind, salt, hash] = stored?.split(":") ?? [];
  if (kind !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = crypto.scryptSync(password, Buffer.from(salt, "base64"), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

/** 10 caractères au moins, sinon un message pour l'utilisateur */
export function passwordProblem(p: unknown): string | null {
  if (typeof p !== "string" || p.length < 10) return "Le mot de passe doit faire au moins 10 caractères";
  if (p.length > 200) return "Mot de passe trop long";
  return null;
}

// ---------- utilisateurs ----------

export const getUser = (id: number) => (db().prepare("SELECT * FROM users WHERE id = ?").get(id) as unknown as User | undefined) ?? null;
export const getUserByEmail = (email: string) => (db().prepare("SELECT * FROM users WHERE email = ?").get(email) as unknown as User | undefined) ?? null;
export function getUserByProvider(provider: "google" | "discord", providerId: string) {
  return (db().prepare(`SELECT * FROM users WHERE ${provider}_id = ?`).get(providerId) as unknown as User | undefined) ?? null;
}
export const listUsers = (ws: number) => db().prepare("SELECT * FROM users WHERE workspace_id = ? ORDER BY role DESC, name").all(ws) as unknown as User[];
export const countOwners = (ws: number) => (db().prepare("SELECT count(*) AS n FROM users WHERE role = 'owner' AND workspace_id = ?").get(ws) as { n: number }).n;

export function createUser(u: { workspace_id: number; email: string; name: string; role: Role; password_hash?: string | null; google_id?: string | null; discord_id?: string | null }) {
  const res = db()
    .prepare("INSERT INTO users (workspace_id, email, name, role, password_hash, google_id, discord_id) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(u.workspace_id, u.email, u.name.slice(0, 60), u.role, u.password_hash ?? null, u.google_id ?? null, u.discord_id ?? null);
  return getUser(Number(res.lastInsertRowid))!;
}

// ---------- espaces ----------

export const getWorkspace = (id: number) => (db().prepare("SELECT * FROM workspaces WHERE id = ?").get(id) as unknown as Workspace | undefined) ?? null;
export const renameWorkspace = (id: number, name: string) => db().prepare("UPDATE workspaces SET name = ? WHERE id = ?").run(name.slice(0, 60), id);
export const setWorkspaceGuild = (id: number, guild: { id: string; name: string } | null) =>
  db().prepare("UPDATE workspaces SET discord_guild_id = ?, discord_guild_name = ? WHERE id = ?").run(guild?.id ?? null, guild?.name.slice(0, 100) ?? null, id);

/** Inscription : un espace neuf et son propriétaire, en une fois */
export function signUp(u: { email: string; name: string; google_id?: string | null; discord_id?: string | null }) {
  db().exec("BEGIN");
  try {
    const ws = Number(db().prepare("INSERT INTO workspaces (name) VALUES (?)").run(`Club de ${u.name}`.slice(0, 60)).lastInsertRowid);
    const user = createUser({ ...u, workspace_id: ws, role: "owner" });
    db().exec("COMMIT");
    return user;
  } catch (err) {
    db().exec("ROLLBACK");
    throw err;
  }
}

export function linkProvider(userId: number, provider: "google" | "discord", providerId: string | null) {
  db().prepare(`UPDATE users SET ${provider}_id = ? WHERE id = ?`).run(providerId, userId);
}
export const setPassword = (userId: number, hash: string | null) => db().prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hash, userId);
export const touchLogin = (userId: number) => db().prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(now(), userId);
export const setRole = (userId: number, role: Role) => db().prepare("UPDATE users SET role = ? WHERE id = ?").run(role, userId);
export const setName = (userId: number, name: string) => db().prepare("UPDATE users SET name = ? WHERE id = ?").run(name.slice(0, 60), userId);
/** Toutes les sessions ouvertes de ce compte cessent de marcher */
export const bumpSessions = (userId: number) => db().prepare("UPDATE users SET session_version = session_version + 1 WHERE id = ?").run(userId);
/** Double authentification : secret en attente, activé (le code de confirmation compte comme utilisé), ou retiré */
export const setTotpPending = (userId: number, secret: string | null) => db().prepare("UPDATE users SET totp_pending = ? WHERE id = ?").run(secret, userId);
export const enableTotp = (userId: number, secret: string, counter: number) =>
  db().prepare("UPDATE users SET totp_secret = ?, totp_pending = NULL, totp_last = ? WHERE id = ?").run(secret, counter, userId);
export const disableTotp = (userId: number) => db().prepare("UPDATE users SET totp_secret = NULL, totp_pending = NULL, totp_last = 0 WHERE id = ?").run(userId);
export const markTotpUsed = (userId: number, counter: number) => db().prepare("UPDATE users SET totp_last = ? WHERE id = ?").run(counter, userId);
export const removeUser = (userId: number) => db().prepare("DELETE FROM users WHERE id = ?").run(userId);

// ---------- invitations ----------

export function createInvite(ws: number, email: string, role: Role, createdBy: string) {
  // une seule invitation en cours par adresse et par espace : la nouvelle remplace l'ancienne
  db().prepare("DELETE FROM invites WHERE email = ? AND workspace_id = ? AND used_at IS NULL").run(email, ws);
  const token = crypto.randomBytes(24).toString("base64url");
  const expires = new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString();
  db().prepare("INSERT INTO invites (workspace_id, email, role, token, created_by, expires_at) VALUES (?, ?, ?, ?, ?, ?)").run(ws, email, role, token, createdBy, expires);
  return getInviteByToken(token)!;
}

export function getInviteByToken(token: unknown): Invite | null {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const inv = db().prepare("SELECT * FROM invites WHERE token = ?").get(token) as unknown as Invite | undefined;
  return inv && !inv.used_at && inv.expires_at > now() ? inv : null;
}

/** Invitation en cours pour cette adresse (connexion Google ou Discord avec la même adresse vérifiée) */
export function getInviteByEmail(email: string): Invite | null {
  const inv = db().prepare("SELECT * FROM invites WHERE email = ? AND used_at IS NULL AND expires_at > ? ORDER BY id DESC").get(email, now()) as unknown as Invite | undefined;
  return inv ?? null;
}

export const markInviteUsed = (id: number) => db().prepare("UPDATE invites SET used_at = ? WHERE id = ?").run(now(), id);
export const listInvites = (ws: number) =>
  db().prepare("SELECT * FROM invites WHERE workspace_id = ? AND used_at IS NULL AND expires_at > ? ORDER BY created_at DESC").all(ws, now()) as unknown as Invite[];
export const revokeInvite = (id: number, ws: number) => db().prepare("DELETE FROM invites WHERE id = ? AND workspace_id = ?").run(id, ws);
