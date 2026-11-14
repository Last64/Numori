import { badRequest, managerWorkspace, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { getTeam, listTeams } from "@/lib/queries";
import { channelProblem } from "@/lib/teamChannel";
import { isColor, isDiscordWebhook, readJson, riotId, str } from "@/lib/validate";

export async function GET() {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return Response.json(listTeams(ws));
}

const MAX_PLAYERS = 20;

/** Roster envoyé avec l'équipe : pseudo obligatoire, doublons de pseudo refusés */
function readRoster(v: unknown) {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) return "Roster invalide";
  if (v.length > MAX_PLAYERS) return `${MAX_PLAYERS} joueurs au plus`;
  const seen = new Set<string>();
  const out: { name: string; role: string | null; discord_id: string | null; is_sub: number; riot_id: string | null }[] = [];
  for (const p of v) {
    const o = (p ?? {}) as Record<string, unknown>;
    const name = str(o.name)?.slice(0, 40);
    if (!name) return "Chaque joueur a besoin d'un pseudo";
    if (seen.has(name.toLowerCase())) return `${name} apparaît deux fois`;
    seen.add(name.toLowerCase());
    const discord = str(o.discord_id);
    out.push({
      name,
      role: str(o.role)?.slice(0, 30) ?? null,
      discord_id: discord && /^\d{15,22}$/.test(discord) ? discord : null,
      is_sub: o.is_sub === true ? 1 : 0,
      riot_id: riotId(o.riot_id),
    });
  }
  return out;
}

/** Crée l'équipe et son roster d'un seul coup : tout ou rien */
export async function POST(req: Request) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const body = await readJson(req);
  const name = str(body.name);
  if (!name) return badRequest("Le nom de l'équipe est obligatoire");
  if (db().prepare("SELECT 1 FROM teams WHERE name = ? AND workspace_id = ?").get(name, ws)) return badRequest("Une équipe porte déjà ce nom");
  const roster = readRoster(body.players);
  if (typeof roster === "string") return badRequest(roster);
  const channel = str(body.discord_channel_id);
  if (channel) {
    const problem = await channelProblem(ws, channel);
    if (problem) return badRequest(problem);
  }
  let id = 0;
  db().exec("BEGIN");
  try {
    const res = db()
      .prepare("INSERT INTO teams (workspace_id, name, game, color, discord_channel_id, discord_webhook) VALUES (?, ?, ?, ?, ?, ?)")
      .run(
        ws,
        name,
        str(body.game),
        isColor(body.color) ? body.color : "#6366f1",
        channel,
        isDiscordWebhook(body.discord_webhook) ? body.discord_webhook.trim() : null,
      );
    id = Number(res.lastInsertRowid);
    const insert = db().prepare("INSERT INTO players (team_id, name, role, discord_id, is_sub, riot_id) VALUES (?, ?, ?, ?, ?, ?)");
    for (const p of roster) insert.run(id, p.name, p.role, p.discord_id, p.is_sub, p.riot_id);
    db().exec("COMMIT");
  } catch (err) {
    db().exec("ROLLBACK");
    throw err;
  }
  return Response.json(getTeam(id, ws), { status: 201 });
}
