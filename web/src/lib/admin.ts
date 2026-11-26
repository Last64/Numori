import { countOwners, createInvite, getUser } from "@/lib/accounts";
import { getSession, type Session } from "@/lib/auth";
import { db } from "@/lib/db";
import { regenerateJoinToken } from "@/lib/teamLink";
import { isSiteAdmin, logUsage } from "@/lib/usage";

/**
 * Outils de l'éditeur du site (page /admin) : fiche détaillée d'un club et corrections rapides.
 * Chaque correction est notée au journal d'utilisation (acteur « admin »).
 */

/** Session de l'éditeur du site, ou null (les routes répondent alors comme si elles n'existaient pas) */
export async function adminSession(): Promise<(Session & { kind: "user" }) | null> {
  const s = await getSession();
  return isSiteAdmin(s) && s?.kind === "user" ? s : null;
}
export const hidden = () => Response.json({ error: "Introuvable" }, { status: 404 });

type Row = Record<string, unknown>;
const all = (sql: string, ...p: (string | number | null)[]) => db().prepare(sql).all(...p) as Row[];
const one = (sql: string, ...p: (string | number | null)[]) => db().prepare(sql).get(...p) as Row | undefined;
const daysAgo = (n: number) => new Date(Date.now() - n * 86400e3).toISOString();

/** Tout ce qu'il faut savoir d'un club pour l'aider ou corriger un problème */
export function clubDetail(ws: number) {
  const w = one("SELECT id, name, created_at, discord_guild_name, public_slug FROM workspaces WHERE id = ?", ws);
  if (!w) return null;
  const d30 = daysAgo(30);
  const nowIso = new Date().toISOString();

  // réponses de chaque joueur convoqué aux événements des 30 derniers jours
  const events = all("SELECT e.id, e.team_id, e.convened FROM events e JOIN teams t ON t.id = e.team_id WHERE t.workspace_id = ? AND e.start_at >= ? AND e.start_at <= ?", ws, d30, nowIso) as {
    id: number;
    team_id: number;
    convened: string | null;
  }[];
  const players = all(
    `SELECT p.id, p.team_id, p.name, p.is_sub, p.discord_id IS NOT NULL AS discord, p.riot_id,
       (SELECT max(at) FROM usage_log l WHERE l.actor = 'player' AND l.actor_id = p.id) AS last_seen
     FROM players p JOIN teams t ON t.id = p.team_id WHERE t.workspace_id = ? ORDER BY p.is_sub, p.name`,
    ws,
  ) as { id: number; team_id: number; name: string; is_sub: number; discord: number; riot_id: string | null; last_seen: string | null }[];
  const answered = new Set(
    (all("SELECT a.event_id, a.player_id FROM availability a JOIN events e ON e.id = a.event_id JOIN teams t ON t.id = e.team_id WHERE t.workspace_id = ? AND e.start_at >= ?", ws, d30) as {
      event_id: number;
      player_id: number;
    }[]).map((a) => `${a.event_id}:${a.player_id}`),
  );
  const rate = new Map<number, { convened: number; answered: number }>();
  for (const e of events) {
    let ids: number[] = [];
    try {
      ids = e.convened ? (JSON.parse(e.convened) as number[]) : players.filter((p) => p.team_id === e.team_id && !p.is_sub).map((p) => p.id);
    } catch {}
    for (const id of ids) {
      const r = rate.get(id) ?? { convened: 0, answered: 0 };
      r.convened++;
      if (answered.has(`${e.id}:${id}`)) r.answered++;
      rate.set(id, r);
    }
  }

  const teams = (all("SELECT id, name, game, color, discord_channel_id IS NOT NULL AS channel, discord_webhook IS NOT NULL AS webhook, join_token IS NOT NULL AS link FROM teams WHERE workspace_id = ? ORDER BY name", ws) as {
    id: number;
    name: string;
    game: string | null;
    color: string;
    channel: number;
    webhook: number;
    link: number;
  }[]).map((t) => ({
    ...t,
    channel: !!t.channel,
    webhook: !!t.webhook,
    link: !!t.link,
    players: players
      .filter((p) => p.team_id === t.id)
      .map((p) => {
        const r = rate.get(p.id);
        return { id: p.id, name: p.name, sub: !!p.is_sub, discord: !!p.discord, riot: p.riot_id, lastSeen: p.last_seen, rate: r && r.convened ? Math.round((r.answered / r.convened) * 100) : null, convened: r?.convened ?? 0 };
      }),
  }));

  const staff = all(
    "SELECT id, name, email, role, created_at, last_login_at, google_id IS NOT NULL AS google, discord_id IS NOT NULL AS discord, password_hash IS NOT NULL AS password FROM users WHERE workspace_id = ? ORDER BY role DESC, name",
    ws,
  ).map((u) => ({
    id: Number(u.id),
    name: String(u.name),
    email: String(u.email),
    role: String(u.role),
    createdAt: String(u.created_at),
    lastLogin: (u.last_login_at as string | null) ?? null,
    methods: [u.google ? "Google" : null, u.discord ? "Discord" : null, u.password ? "mot de passe" : null].filter(Boolean) as string[],
  }));

  const upcoming = all(
    `SELECT e.id, e.title, e.type, e.start_at, e.convened, t.name AS team, t.id AS team_id,
       (SELECT count(*) FROM availability a WHERE a.event_id = e.id) AS answers
     FROM events e JOIN teams t ON t.id = e.team_id WHERE t.workspace_id = ? AND e.start_at >= ? ORDER BY e.start_at LIMIT 15`,
    ws,
    nowIso,
  ).map((e) => {
    let convened = 0;
    try {
      convened = e.convened ? (JSON.parse(String(e.convened)) as number[]).length : players.filter((p) => p.team_id === e.team_id && !p.is_sub).length;
    } catch {}
    return { id: Number(e.id), title: String(e.title), type: String(e.type), start: String(e.start_at), team: String(e.team), answers: Number(e.answers), convened };
  });

  const activity = all(
    `SELECT l.at, l.actor, l.action, l.detail, u.name AS user_name, p.name AS player_name
     FROM usage_log l
     LEFT JOIN users u ON l.actor IN ('staff', 'admin') AND u.id = l.actor_id
     LEFT JOIN players p ON l.actor = 'player' AND p.id = l.actor_id
     WHERE l.workspace_id = ? ORDER BY l.at DESC LIMIT 60`,
    ws,
  ).map((r) => ({
    at: String(r.at),
    actor: String(r.actor),
    who: (r.user_name as string | null) ?? (r.player_name as string | null) ?? (r.actor === "site" ? "Accès de secours" : r.actor === "bot" ? "Bot" : "—"),
    action: String(r.action),
    detail: (r.detail as string | null) ?? null,
  }));

  return {
    id: Number(w.id),
    name: String(w.name),
    createdAt: String(w.created_at),
    guild: (w.discord_guild_name as string | null) ?? null,
    publicSlug: (w.public_slug as string | null) ?? null,
    teams,
    staff,
    upcoming,
    activity,
  };
}
export type ClubDetail = NonNullable<ReturnType<typeof clubDetail>>;

export const FIXES = ["team-link", "team-discord", "delete-player", "delete-user", "password-link"] as const;
export type Fix = (typeof FIXES)[number];

/** Une correction rapide ; renvoie un message d'erreur, ou null si c'est fait */
export function applyFix(adminId: number, fix: Fix, id: number): string | null {
  const conn = db();
  const note = (ws: number, detail: string) => logUsage({ ws, actor: "admin", actorId: adminId, action: "fix", detail });
  if (fix === "team-link" || fix === "team-discord") {
    const team = one("SELECT id, name, workspace_id FROM teams WHERE id = ?", id);
    if (!team) return "Équipe introuvable";
    if (fix === "team-link") {
      regenerateJoinToken(id);
      note(Number(team.workspace_id), `Nouveau lien d'équipe : ${team.name}`);
    } else {
      conn.prepare("UPDATE teams SET discord_channel_id = NULL, discord_webhook = NULL WHERE id = ?").run(id);
      note(Number(team.workspace_id), `Salon Discord délié : ${team.name}`);
    }
    return null;
  }
  if (fix === "delete-player") {
    const p = one("SELECT p.id, p.name, t.workspace_id, t.name AS team FROM players p JOIN teams t ON t.id = p.team_id WHERE p.id = ?", id);
    if (!p) return "Joueur introuvable";
    conn.prepare("DELETE FROM players WHERE id = ?").run(id);
    note(Number(p.workspace_id), `Joueur retiré : ${p.name} (${p.team})`);
    return null;
  }
  const u = getUser(id);
  if (!u) return "Compte introuvable";
  if (fix === "password-link") return "Utiliser passwordLink";
  if (u.id === adminId) return "Tu ne peux pas supprimer ton propre compte ici";
  if (u.role === "owner" && countOwners(u.workspace_id) <= 1) return "C'est le seul propriétaire du club : nomme d'abord un autre propriétaire";
  conn.prepare("DELETE FROM users WHERE id = ?").run(id);
  note(u.workspace_id, `Compte staff supprimé : ${u.name} (${u.email})`);
  return null;
}

/** Dernières actions de l'éditeur (mode support et corrections), tous clubs confondus */
export function adminActions(limit = 30) {
  return all(
    "SELECT l.at, l.action, l.detail, w.name AS club FROM usage_log l LEFT JOIN workspaces w ON w.id = l.workspace_id WHERE l.actor = 'admin' AND l.action IN ('support', 'fix') ORDER BY l.at DESC LIMIT ?",
    limit,
  ).map((r) => ({ at: String(r.at), action: String(r.action), detail: (r.detail as string | null) ?? "", club: (r.club as string | null) ?? "—" }));
}

/**
 * Mot de passe oublié (le site n'envoie pas d'e-mail) : un lien d'invitation sur le compte existant, à envoyer en MP.
 * Il permet de choisir un nouveau mot de passe, une seule fois, pendant 7 jours. Renvoie le jeton, ou un message d'erreur.
 */
export function passwordLink(adminId: number, id: number): { token: string } | { error: string } {
  const u = getUser(id);
  if (!u) return { error: "Compte introuvable" };
  const invite = createInvite(u.workspace_id, u.email, u.role, "Numori (support)");
  logUsage({ ws: u.workspace_id, actor: "admin", actorId: adminId, action: "fix", detail: `Lien de nouveau mot de passe : ${u.name} (${u.email})` });
  return { token: invite.token };
}
