import { isBot, unauthorized } from "@/lib/auth";
import { pendingMentions } from "@/lib/vods";

/** Pour le bot : les remarques de VOD qui mentionnent des joueurs, à poster dans le salon de l'équipe */
export async function GET() {
  if (!(await isBot())) return unauthorized();
  return Response.json(pendingMentions());
}
