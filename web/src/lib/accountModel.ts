/** Types et libellés des comptes, sans accès à la base (utilisables dans le navigateur) */

export type Role = "owner" | "staff";
export const ROLE_LABEL: Record<Role, string> = { owner: "Propriétaire", staff: "Staff" };
export const isRole = (v: unknown): v is Role => v === "owner" || v === "staff";

export type User = {
  id: number;
  /** espace du club de ce compte */
  workspace_id: number;
  email: string;
  name: string;
  role: Role;
  password_hash: string | null;
  google_id: string | null;
  discord_id: string | null;
  created_at: string;
  last_login_at: string | null;
  /** augmente à chaque « se déconnecter de partout » ou changement de mot de passe */
  session_version: number;
  /** double authentification : secret de l'appli à codes (null = désactivée), secret en attente de confirmation, dernier code utilisé */
  totp_secret: string | null;
  totp_pending: string | null;
  totp_last: number;
};
/** Ce qui peut sortir vers le navigateur */
export type PublicUser = Omit<User, "password_hash" | "google_id" | "discord_id" | "session_version" | "totp_secret" | "totp_pending" | "totp_last"> & {
  has_password: boolean;
  google: boolean;
  discord: boolean;
  totp: boolean;
};

export type Invite = { id: number; workspace_id: number; email: string; role: Role; token: string; created_by: string; created_at: string; expires_at: string; used_at: string | null };
