import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createPlayerToken } from "./auth";
import { db } from "./db";
import { notifyPlayers } from "./push";

/**
 * VOD review : le staff dépose une vidéo (envoyée en morceaux de 8 Mo), la regarde dans Numori et y laisse des
 * remarques horodatées qui peuvent mentionner des joueurs de l'équipe. Les joueurs mentionnés sont prévenus par
 * le bot (salon de l'équipe) et par une notification.
 *
 * Limites (le serveur est partagé entre les clubs) : 2 Go par vidéo, 10 Go par club, effacée 30 jours après le dépôt.
 * Les vidéos ne sont pas converties (le serveur n'a pas la puissance) : MP4, WebM ou MOV, lus tels quels par le navigateur.
 * Elles ne sont pas dans les sauvegardes quotidiennes (seulement la base).
 */

const GB = 1024 ** 3;
export const VOD_MAX_SIZE = 2 * GB;
export const VOD_QUOTA = 10 * GB;
export const VOD_DAYS = 30;
/** taille d'un morceau envoyé : sous la limite de 10 Mo que Next garde en mémoire pour proxy.ts */
export const VOD_CHUNK = 8 * 1024 * 1024;
export const VOD_TYPES: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };

export type Vod = {
  id: number;
  workspace_id: number;
  team_id: number;
  title: string;
  file: string;
  mime: string;
  size: number;
  received: number;
  ready: number;
  created_by: string;
  created_at: string;
  expires_at: string;
};
export type VodNote = { id: number; vod_id: number; at: number; text: string; author: string; mentions: number[]; created_at: string };

/** Dossier des vidéos, à côté de la base (dans Docker : /data/vods) */
export function vodDir() {
  const base = path.dirname(process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "planning.db"));
  const dir = path.join(base, "vods");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
export const vodPath = (v: Pick<Vod, "file">) => path.join(vodDir(), v.file);

export const getVod = (id: number) => (db().prepare("SELECT * FROM vods WHERE id = ?").get(id) as unknown as Vod | undefined) ?? null;

/** Place utilisée par un club, envois en cours compris */
export const usedBytes = (ws: number) => (db().prepare("SELECT coalesce(sum(size), 0) AS n FROM vods WHERE workspace_id = ?").get(ws) as { n: number }).n;

export function listVods(ws: number) {
  return db()
    .prepare(
      `SELECT v.*, t.name AS team_name, t.color AS team_color, (SELECT count(*) FROM vod_notes n WHERE n.vod_id = v.id) AS notes
       FROM vods v JOIN teams t ON t.id = v.team_id WHERE v.workspace_id = ? ORDER BY v.created_at DESC`,
    )
    .all(ws) as unknown as (Vod & { team_name: string; team_color: string; notes: number })[];
}

/** Commence un dépôt : vérifie le type, la taille et la place du club, crée un fichier vide. Renvoie la VOD ou un message */
export function createVod(ws: number, teamId: number, title: string, mime: string, size: number, by: string): Vod | string {
  const ext = VOD_TYPES[mime];
  if (!ext) return "Format non lu par les navigateurs : dépose un MP4, un WebM ou un MOV (dans OBS : enregistrer en MP4)";
  if (!Number.isInteger(size) || size <= 0) return "Fichier vide";
  if (size > VOD_MAX_SIZE) return "La vidéo dépasse 2 Go : coupe-la ou baisse la qualité de l'enregistrement";
  if (usedBytes(ws) + size > VOD_QUOTA) return "Plus assez de place pour le club (10 Go) : supprime une ancienne VOD";
  // garde-fou pour tout le serveur (base, sauvegardes et autres clubs) : toujours 5 Go libres
  const disk = fs.statfsSync(vodDir());
  if (disk.bavail * disk.bsize - size < 5 * GB) return "Le serveur est presque plein : réessaie plus tard, ou écris au support";
  const file = `${crypto.randomBytes(16).toString("hex")}.${ext}`;
  fs.writeFileSync(path.join(vodDir(), file), "");
  const expires = new Date(Date.now() + VOD_DAYS * 86_400_000).toISOString();
  const res = db()
    .prepare("INSERT INTO vods (workspace_id, team_id, title, file, mime, size, created_by, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(ws, teamId, title.slice(0, 120), file, mime, size, by.slice(0, 60), expires);
  return getVod(Number(res.lastInsertRowid))!;
}

/** Ajoute un morceau à la suite (offset = octets déjà reçus, pour reprendre sans trou ni doublon). Renvoie un message ou null */
// VODs en train de recevoir un morceau : deux envois en même temps (deux onglets, une reprise trop rapide)
// écriraient les mêmes octets deux fois dans le fichier
const writing = new Set<number>();

export async function appendChunk(vod: Vod, offset: number, data: Uint8Array): Promise<string | null> {
  if (vod.ready) return "Vidéo déjà complète";
  if (writing.has(vod.id)) return "Un autre envoi de cette vidéo est en cours";
  if (offset !== vod.received) return `Reprise attendue à l'octet ${vod.received}`;
  if (!data.length || data.length > VOD_CHUNK) return "Morceau invalide";
  if (vod.received + data.length > vod.size) return "La vidéo dépasse la taille annoncée";
  writing.add(vod.id);
  try {
    // l'état a pu changer pendant la lecture du corps de la requête : on relit avant d'écrire
    const fresh = getVod(vod.id);
    if (!fresh || fresh.received !== offset) return `Reprise attendue à l'octet ${fresh?.received ?? 0}`;
    await fs.promises.appendFile(vodPath(vod), data);
    const received = offset + data.length;
    db().prepare("UPDATE vods SET received = ?, ready = ? WHERE id = ?").run(received, received === vod.size ? 1 : 0, vod.id);
    return null;
  } finally {
    writing.delete(vod.id);
  }
}

export function deleteVod(vod: Vod) {
  db().prepare("DELETE FROM vods WHERE id = ?").run(vod.id);
  fs.rmSync(vodPath(vod), { force: true });
}

/**
 * Ménage (appelé toutes les minutes avec les rappels du bot, et à chaque dépôt) : VODs expirées, envois abandonnés
 * depuis plus d'un jour, et fichiers restés sans VOD (équipe ou club supprimé).
 */
export function cleanupVods() {
  const now = new Date();
  const stale = new Date(now.getTime() - 86_400_000).toISOString();
  const old = db().prepare("SELECT * FROM vods WHERE expires_at < ? OR (ready = 0 AND created_at < ?)").all(now.toISOString(), stale) as unknown as Vod[];
  for (const v of old) deleteVod(v);
  const known = new Set((db().prepare("SELECT file FROM vods").all() as { file: string }[]).map((r) => r.file));
  for (const f of fs.readdirSync(vodDir())) if (!known.has(f)) fs.rmSync(path.join(vodDir(), f), { force: true });
}

// ---------- qui peut regarder ----------

export type VodViewer = { kind: "staff" } | { kind: "player"; playerId: number; token: string };

/**
 * Le staff du club, un joueur de l'équipe avec son lien perso, ou un joueur connecté avec Discord inscrit dans l'équipe.
 * Le jeton renvoyé pour un joueur sert à charger la vidéo (balise <video>) sans cookie de staff.
 */
export function vodViewer(vod: Vod, who: { ws: number | null; playerId: number | null; discordId: string | null }): VodViewer | null {
  if (who.ws === vod.workspace_id) return { kind: "staff" };
  const inTeam = (pid: number) => !!db().prepare("SELECT 1 FROM players WHERE id = ? AND team_id = ?").get(pid, vod.team_id);
  if (who.playerId && inTeam(who.playerId)) return { kind: "player", playerId: who.playerId, token: createPlayerToken(who.playerId, 2) };
  if (who.discordId) {
    const p = db().prepare("SELECT id FROM players WHERE discord_id = ? AND team_id = ?").get(who.discordId, vod.team_id) as { id: number } | undefined;
    if (p) return { kind: "player", playerId: p.id, token: createPlayerToken(p.id, 2) };
  }
  return null;
}

// ---------- remarques ----------

const parseNote = (r: Record<string, unknown>): VodNote => ({ ...(r as unknown as VodNote), mentions: JSON.parse(String(r.mentions || "[]")) });

export const listNotes = (vodId: number) =>
  (db().prepare("SELECT id, vod_id, at, text, author, mentions, created_at FROM vod_notes WHERE vod_id = ? ORDER BY at, id").all(vodId) as Record<string, unknown>[]).map(parseNote);

/** Joueurs de l'équipe de la VOD (pour mentionner) */
export const vodPlayers = (vod: Vod) =>
  db().prepare("SELECT id, name, discord_id FROM players WHERE team_id = ? ORDER BY is_sub, name").all(vod.team_id) as { id: number; name: string; discord_id: string | null }[];

/** Nouvelle remarque ; les mentions sont limitées aux joueurs de l'équipe. Renvoie la remarque ou un message */
export function addNote(vod: Vod, at: number, text: string, author: string, mentions: unknown): VodNote | string {
  const clean = text.trim().slice(0, 1000);
  if (!clean) return "La remarque est vide";
  if (!Number.isFinite(at) || at < 0 || at > 24 * 3600) return "Moment invalide";
  const team = new Set(vodPlayers(vod).map((p) => p.id));
  const ids = Array.isArray(mentions) ? [...new Set(mentions.map(Number).filter((id) => team.has(id)))].slice(0, 10) : [];
  const res = db()
    .prepare("INSERT INTO vod_notes (vod_id, at, text, author, mentions, discord_sent) VALUES (?, ?, ?, ?, ?, ?)")
    .run(vod.id, Math.round(at * 10) / 10, clean, author.slice(0, 60), JSON.stringify(ids), ids.length ? 0 : 1);
  return parseNote(db().prepare("SELECT * FROM vod_notes WHERE id = ?").get(Number(res.lastInsertRowid)) as Record<string, unknown>);
}

export const deleteNote = (vod: Vod, noteId: number) => db().prepare("DELETE FROM vod_notes WHERE id = ? AND vod_id = ?").run(noteId, vod.id);

export const formatAt = (s: number) => {
  const t = Math.floor(s);
  const h = Math.floor(t / 3600);
  const mm = String(Math.floor((t % 3600) / 60)).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(t % 60).padStart(2, "0")}`;
};

/** Notification à chaque joueur mentionné, avec un lien perso qui ouvre la VOD au bon moment */
export async function notifyMentions(vod: Vod, note: VodNote) {
  await Promise.all(
    note.mentions.map((pid) =>
      notifyPlayers([pid], {
        title: `VOD : ${vod.title}`,
        body: `${note.author} à ${formatAt(note.at)} : ${note.text}`.slice(0, 180),
        url: `/vod/${vod.id}?at=${Math.floor(note.at)}&t=${createPlayerToken(pid)}`,
        tag: `vod-${note.id}-${pid}`,
      }),
    ),
  ).catch((err) => console.error("Notification :", (err as Error).message));
}

/**
 * Pour le bot : les remarques avec mentions pas encore postées sur Discord. Celles d'une équipe sans salon,
 * ou dont aucun joueur mentionné n'a Discord, sont marquées faites (la notification suffit).
 */
export function pendingMentions() {
  const rows = db()
    .prepare(
      `SELECT n.id, n.at, n.text, n.author, n.mentions, v.id AS vod_id, v.title, t.name AS team, t.discord_channel_id AS channel
       FROM vod_notes n JOIN vods v ON v.id = n.vod_id JOIN teams t ON t.id = v.team_id
       WHERE n.discord_sent = 0 ORDER BY n.id LIMIT 20`,
    )
    .all() as Record<string, unknown>[];
  const out = [];
  for (const r of rows) {
    const ids = JSON.parse(String(r.mentions || "[]")) as number[];
    const players = ids.length
      ? (db().prepare(`SELECT name, discord_id FROM players WHERE id IN (${ids.map(() => "?").join(",")})`).all(...ids) as { name: string; discord_id: string | null }[])
      : [];
    if (!r.channel || !players.some((p) => p.discord_id)) {
      markMentionSent(Number(r.id));
      continue;
    }
    out.push({
      id: Number(r.id),
      vod_id: Number(r.vod_id),
      title: String(r.title),
      team: { name: String(r.team), discord_channel_id: String(r.channel) },
      at: Number(r.at),
      text: String(r.text),
      author: String(r.author),
      players,
    });
  }
  return out;
}
export const markMentionSent = (id: number) => db().prepare("UPDATE vod_notes SET discord_sent = 1 WHERE id = ?").run(id);
