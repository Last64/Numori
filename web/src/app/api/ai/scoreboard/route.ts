import { badRequest, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, readScoreboard, ScoreboardError, scoreboardAiConfigured, type ImageType } from "@/lib/ai/scoreboard";
import { gameOfTeam } from "@/lib/games";
import { getEvent, getTeam } from "@/lib/queries";
import { blockedFor, recordFailure, tooMany } from "@/lib/rateLimit";

/** État : la lecture IA est-elle configurée ? */
export async function GET() {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return Response.json({ configured: scoreboardAiConfigured() });
}

/** Formulaire : image (capture du scoreboard) + eventId. Renvoie les lignes lues, sans rien enregistrer. */
export async function POST(req: Request) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  if (!scoreboardAiConfigured()) return Response.json({ error: "La lecture des captures n'est pas activée sur ce site" }, { status: 503 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("image");
  const event = getEvent(Number(form?.get("eventId")), ws);
  if (!event) return notFound("Événement introuvable");
  if (!(file instanceof File)) return badRequest("Ajoute une capture d'écran");
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return badRequest("Format accepté : PNG, JPEG, WebP ou GIF");
  if (file.size > MAX_IMAGE_BYTES) return badRequest("Image trop lourde (5 Mo maximum) : recadre-la sur le tableau");
  const team = getTeam(event.team_id, ws)!;
  // chaque lecture est facturée par Anthropic : 30 par heure et par adresse, largement assez pour saisir un match
  const wait = await blockedFor("scoreboard", 30);
  if (wait) return tooMany(wait);
  await recordFailure("scoreboard", 60 * 60_000);
  try {
    const data = Buffer.from(await file.arrayBuffer()).toString("base64");
    return Response.json(await readScoreboard({ data, type: file.type as ImageType }, gameOfTeam(team.game), team.players));
  } catch (err) {
    if (err instanceof ScoreboardError) return Response.json({ error: err.message }, { status: 502 });
    throw err;
  }
}
