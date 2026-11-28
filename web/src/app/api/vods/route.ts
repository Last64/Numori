import { badRequest, getSession, managerWorkspace, unauthorized } from "@/lib/auth";
import { getTeam } from "@/lib/queries";
import { readJson, str } from "@/lib/validate";
import { VOD_CHUNK, VOD_MAX_SIZE, VOD_QUOTA, cleanupVods, createVod, listVods, usedBytes } from "@/lib/vods";

/** Les VODs du club et la place utilisée */
export async function GET() {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return Response.json({ vods: listVods(ws), used: usedBytes(ws), quota: VOD_QUOTA, maxSize: VOD_MAX_SIZE, chunk: VOD_CHUNK });
}

/** Commence un dépôt : { team_id, title, mime, size } ; le fichier arrive ensuite par morceaux (…/chunk) */
export async function POST(req: Request) {
  const session = await getSession();
  const ws = await managerWorkspace();
  if (!session || !ws) return unauthorized();
  const body = await readJson(req);
  const team = getTeam(Number(body.team_id) || 0, ws);
  if (!team) return badRequest("Choisis l'équipe");
  const title = str(body.title);
  if (!title) return badRequest("Donne un titre à la VOD");
  cleanupVods();
  const by = session.kind === "user" ? session.user.name : "Staff";
  const vod = createVod(ws, team.id, title, String(body.mime ?? ""), Number(body.size), by);
  if (typeof vod === "string") return badRequest(vod);
  return Response.json(vod, { status: 201 });
}
