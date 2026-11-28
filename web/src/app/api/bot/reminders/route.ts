import { after, type NextRequest } from "next/server";
import { isBot, unauthorized } from "@/lib/auth";
import { touchState } from "@/lib/appState";
import { detailFacts } from "@/lib/discordMessage";
import { getGame } from "@/lib/games";
import { autoImportValorant } from "@/lib/importers/valorant";
import { notifyLineupAlerts } from "@/lib/push";
import { getTeam, dueReminders } from "@/lib/queries";
import { cleanupVods } from "@/lib/vods";

/**
 * Pour le bot (tous les clubs) : les événements qui commencent bientôt et dont le rappel n'est pas parti.
 * Chaque rappel est posté dans le salon relié à l'équipe, avec les joueurs convoqués à mentionner.
 */
export async function GET(req: NextRequest) {
  if (!(await isBot())) return unauthorized();
  touchState("bot_last_seen");
  // le bot passe toutes les minutes : on en profite pour importer les stats des matchs Valorant qui viennent de finir
  after(() => autoImportValorant().catch((err) => console.error("Import Valorant :", (err as Error).message)));
  // et on prévient le staff des lineups incomplètes dans les 3 prochaines heures
  // et on efface les VODs expirées (30 jours) ou dont l'envoi a été abandonné
  after(() => {
    try {
      cleanupVods();
    } catch (err) {
      console.error("Ménage des VODs :", (err as Error).message);
    }
  });
  after(() => notifyLineupAlerts().catch((err) => console.error("Alerte lineup :", (err as Error).message)));
  const minutes = Number(req.nextUrl.searchParams.get("minutes")) || 60;
  return Response.json(
    dueReminders(minutes).map((e) => {
      const team = getTeam(e.team_id, null);
      const called = (team?.players ?? []).filter((p) => (e.convened ? e.convened.includes(p.id) : !p.is_sub));
      return {
        id: e.id,
        type: e.type,
        title: e.title,
        start_at: e.start_at,
        end_at: e.end_at,
        opponent: e.opponent,
        location: e.location,
        notes: e.notes,
        game: getGame(e.game).name,
        team: { name: e.team.name, discord_channel_id: e.team.discord_channel_id },
        facts: detailFacts(e),
        called: called.map((p) => ({ name: p.name, discord_id: p.discord_id })),
        pending: e.pending.map((p) => p.name),
      };
    }),
  );
}
