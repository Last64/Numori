import { gameOfTeam, requiredPlayers } from "./games";
import { getTeam, listEvents } from "./queries";
import { teamSlots } from "./slots";

/** Grille d'une équipe pour une semaine (page Dispos) : joueurs, créneaux, lineup requise et événements déjà prévus */
export function teamWeekGrid(ws: number, teamId: number, week: string) {
  const team = getTeam(teamId, ws);
  if (!team) return null;
  const starters = team.players.filter((p) => !p.is_sub).length;
  // événements de l'équipe autour de la semaine (avec une marge pour les fuseaux) : leurs créneaux ne sont pas proposés
  const from = new Date(`${week}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - 1);
  const to = new Date(from);
  to.setUTCDate(to.getUTCDate() + 9);
  const events = listEvents(ws, { from: from.toISOString(), to: to.toISOString(), teamIds: [team.id] }).map((e) => ({
    id: e.id,
    title: e.title,
    start_at: e.start_at,
    end_at: e.end_at,
  }));
  return {
    week,
    required: requiredPlayers(gameOfTeam(team.game), {}, starters),
    players: team.players,
    slots: teamSlots(team.id, week),
    events,
  };
}
export type TeamWeekGrid = NonNullable<ReturnType<typeof teamWeekGrid>>;
