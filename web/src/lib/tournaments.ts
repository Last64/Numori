import { db } from "./db";
import { isFormat, progress, type Participant, type TMatch, type Tournament, type TournamentSummary } from "./tournamentModel";

export * from "./tournamentModel";

type Row = Omit<Tournament, "participants" | "matches"> & { participants: string; matches: string };

const parse = <T>(s: string, fallback: T): T => {
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
};

function fromRow(r: Row): Tournament {
  return { ...r, format: isFormat(r.format) ? r.format : "single", participants: parse<Participant[]>(r.participants, []), matches: parse<TMatch[]>(r.matches, []) };
}

/** Un tournoi ; `ws` : l'espace de la personne connectée, null pour les traitements internes */
export function getTournament(id: number, ws: number | null): Tournament | null {
  const row = (ws === null
    ? db().prepare("SELECT * FROM tournaments WHERE id = ?").get(id)
    : db().prepare("SELECT * FROM tournaments WHERE id = ? AND workspace_id = ?").get(id, ws)) as unknown as Row | undefined;
  return row ? fromRow(row) : null;
}

/** Tournoi partagé, pour la page publique : sans l'équipe ni les événements du planning */
export function getSharedTournament(token: string) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  const row = db().prepare("SELECT * FROM tournaments WHERE share_token = ?").get(token) as unknown as Row | undefined;
  if (!row) return null;
  const t = fromRow(row);
  return { ...t, team_id: null, matches: t.matches.map((m) => ({ ...m, event_id: null })) };
}

export function listTournaments(ws: number): TournamentSummary[] {
  const rows = db().prepare("SELECT * FROM tournaments WHERE workspace_id = ? ORDER BY coalesce(starts_on, created_at) DESC").all(ws) as unknown as Row[];
  return rows.map((r) => {
    const t = fromRow(r);
    return {
      id: t.id, name: t.name, game: t.game, format: t.format, best_of: t.best_of, team_id: t.team_id, starts_on: t.starts_on, share_token: t.share_token,
      created_at: t.created_at, updated_at: t.updated_at, participant_count: t.participants.length, ...progress(t),
    };
  });
}

export function saveMatches(id: number, matches: TMatch[]) {
  db()
    .prepare("UPDATE tournaments SET matches = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?")
    .run(JSON.stringify(matches), id);
}
