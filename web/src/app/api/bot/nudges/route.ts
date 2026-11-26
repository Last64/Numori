import { after } from "next/server";
import { isBot, unauthorized } from "@/lib/auth";
import { dueNudges, markNudged, notifyNudge } from "@/lib/nudges";

/**
 * Pour le bot : les relances de la veille à poster (joueurs convoqués qui n'ont pas répondu).
 * Une équipe sans salon Discord, ou sans joueur en attente, est traitée ici : notification seulement, ou rien.
 */
export async function GET() {
  if (!(await isBot())) return unauthorized();
  const out = [];
  for (const e of dueNudges()) {
    if (!e.pending.length) {
      markNudged(e.id);
      continue;
    }
    if (!e.team.discord_channel_id) {
      if (markNudged(e.id)) after(() => notifyNudge(e.id));
      continue;
    }
    out.push({
      id: e.id,
      type: e.type,
      title: e.title,
      start_at: e.start_at,
      team: { name: e.team.name, discord_channel_id: e.team.discord_channel_id },
      pending: e.pending.map((p) => ({ name: p.name, discord_id: p.discord_id })),
    });
  }
  return Response.json(out);
}
