import { playerCalendarUrl } from "./calendarLinks";
import { gameOfTeam } from "./games";
import { weekStartOf } from "./heatmap";
import { getTeam, listEvents } from "./queries";
import { playerSlots, type getPlayer } from "./slots";
import { teamStats } from "./stats";

/**
 * Ce que voit un joueur sur sa page (lien perso, sans compte) : sa grille de la semaine et les prochains événements.
 * Utilisé par l'API (/api/me/…) et par la page elle-même, pour tout envoyer d'un coup au premier affichage.
 */
type Player = NonNullable<ReturnType<typeof getPlayer>>;

const DAYS_AHEAD = 21;

export function playerWeek(player: Player, week = weekStartOf(new Date())) {
  const team = getTeam(player.team_id, null)!;
  return {
    week,
    player: { id: player.id, name: player.name, discord: !!player.discord_id },
    calendar: playerCalendarUrl(player.id),
    team: { name: team.name, color: team.color, game: gameOfTeam(team.game).id },
    slots: playerSlots(player.id, week),
  };
}
export type PlayerWeek = ReturnType<typeof playerWeek>;

export function playerEvents(player: Player) {
  const now = new Date();
  const team = getTeam(player.team_id, null)!;
  const events = listEvents(team.workspace_id, { from: now.toISOString(), to: new Date(now.getTime() + DAYS_AHEAD * 86_400_000).toISOString(), teamIds: [player.team_id] });
  return events.map((e) => ({
    id: e.id,
    type: e.type,
    title: e.title,
    start_at: e.start_at,
    end_at: e.end_at,
    opponent: e.opponent,
    location: e.location,
    mine: e.availability.find((a) => a.player_id === player.id)?.status ?? null,
    // convoqué : choisi pour cet événement, ou titulaire quand le staff n'a rien précisé
    convened: e.convened ? e.convened.includes(player.id) : !player.is_sub,
    present: e.availability.filter((a) => a.status === "YES").length,
  }));
}
export type PlayerEvent = ReturnType<typeof playerEvents>[number];

/**
 * Les stats du joueur sur 90 jours : ses réponses, sa présence, ses performances, et les derniers résultats de l'équipe.
 * Rien sur ses coéquipiers : chacun ne voit que ses propres chiffres.
 */
export function playerStats(player: Player) {
  const team = getTeam(player.team_id, null)!;
  const s = teamStats(team.id, team.workspace_id, 90);
  const me = s?.players.find((p) => p.id === player.id);
  if (!s || !me) return null;
  return {
    days: s.days,
    events: me.events,
    responded: me.responded,
    responseRate: me.responseRate,
    checked: me.checked,
    presenceRate: me.presenceRate,
    punctuality: me.punctuality,
    unforeseen: me.unforeseen,
    perf: me.perf,
    team: s.totals,
    recent: s.recent.slice(0, 5).map((r) => ({ id: r.id, title: r.title, start_at: r.start_at, outcome: r.result.outcome, scoreUs: r.result.scoreUs, scoreThem: r.result.scoreThem })),
  };
}
export type PlayerStats = NonNullable<ReturnType<typeof playerStats>>;
