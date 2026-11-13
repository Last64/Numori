import { db, type Player } from "./db";
import { isSlotStatus, SLOT_COUNT, shiftWeek, type Slot } from "./heatmap";

export function teamSlots(teamId: number, weekStart: string): Slot[] {
  return db()
    .prepare(
      `SELECT s.player_id, s.day, s.slot, s.status FROM availability_slots s JOIN players p ON p.id = s.player_id
       WHERE p.team_id = ? AND s.week_start = ?`,
    )
    .all(teamId, weekStart) as unknown as Slot[];
}

export function playerSlots(playerId: number, weekStart: string): Slot[] {
  return db()
    .prepare("SELECT player_id, day, slot, status FROM availability_slots WHERE player_id = ? AND week_start = ?")
    .all(playerId, weekStart) as unknown as Slot[];
}

export type CellChange = { day: number; slot: number; status: string | null };

/** Applique des changements de cases ; status null efface la case. Renvoie le nombre de cases valides. */
export function applyCells(playerId: number, weekStart: string, cells: unknown): number {
  const list = (Array.isArray(cells) ? cells : []).slice(0, 7 * SLOT_COUNT) as CellChange[];
  const valid = list.filter(
    (c) =>
      Number.isInteger(c?.day) && c.day >= 0 && c.day <= 6 && Number.isInteger(c?.slot) && c.slot >= 0 && c.slot < SLOT_COUNT && (c.status === null || isSlotStatus(c.status)),
  );
  const upsert = db().prepare(
    `INSERT INTO availability_slots (player_id, week_start, day, slot, status) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(player_id, week_start, day, slot) DO UPDATE SET status = excluded.status`,
  );
  const remove = db().prepare("DELETE FROM availability_slots WHERE player_id = ? AND week_start = ? AND day = ? AND slot = ?");
  db().exec("BEGIN");
  try {
    for (const c of valid) {
      if (c.status === null) remove.run(playerId, weekStart, c.day, c.slot);
      else upsert.run(playerId, weekStart, c.day, c.slot, c.status);
    }
    db().exec("COMMIT");
  } catch (err) {
    db().exec("ROLLBACK");
    throw err;
  }
  return valid.length;
}

/** Reprend la semaine précédente là où le joueur n'a encore rien rempli */
export function copyPreviousWeek(playerId: number, weekStart: string) {
  return db()
    .prepare(
      `INSERT OR IGNORE INTO availability_slots (player_id, week_start, day, slot, status)
       SELECT player_id, ?, day, slot, status FROM availability_slots WHERE player_id = ? AND week_start = ?`,
    )
    .run(weekStart, playerId, shiftWeek(weekStart, -1)).changes;
}

/** Un joueur ; `ws` : l'espace de la personne connectée, null quand le joueur vient d'un lien perso déjà vérifié */
export function getPlayer(id: number, ws: number | null) {
  const p = db()
    .prepare("SELECT p.*, t.workspace_id FROM players p JOIN teams t ON t.id = p.team_id WHERE p.id = ?")
    .get(id) as unknown as (Player & { workspace_id: number }) | undefined;
  if (!p || (ws !== null && p.workspace_id !== ws)) return null;
  const { workspace_id: _ws, ...player } = p;
  void _ws;
  return player as Player;
}
