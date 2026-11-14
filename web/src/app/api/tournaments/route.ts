import { badRequest, managerWorkspace, unauthorized } from "@/lib/auth";
import { db } from "@/lib/db";
import { GAMES } from "@/lib/games";
import { getTeam } from "@/lib/queries";
import { BEST_OF, MAX_PARTICIPANTS, buildDouble, buildGroups, buildLeague, buildSingle, getTournament, isFormat, listTournaments, type Participant, type TMatch } from "@/lib/tournaments";
import { readJson, str } from "@/lib/validate";

export async function GET() {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return Response.json(listTournaments(ws));
}

/**
 * Body : { name, game, format: "single" | "double" | "league" | "groups", best_of, team_id?, participants: string[], seeding: "list" | "random", starts_on?,
 *   groups?: nombre de poules, qualified?: qualifiés par poule }
 * Notre équipe (team_id) est ajoutée en tête de liste.
 */
export async function POST(req: Request) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const body = await readJson(req);
  const name = str(body.name)?.slice(0, 80);
  if (!name) return badRequest("Le nom du tournoi est obligatoire");
  const game = GAMES.find((g) => g.id === body.game)?.id;
  if (!game) return badRequest("Jeu inconnu");
  const format = isFormat(body.format) ? body.format : "single";
  const bestOf = (BEST_OF as readonly number[]).includes(Number(body.best_of)) ? Number(body.best_of) : 1;
  const team = body.team_id ? getTeam(Number(body.team_id), ws) : null;
  if (body.team_id && !team) return badRequest("Équipe introuvable");

  const seen = new Set<string>();
  const names: { name: string; ours: boolean }[] = [];
  if (team) {
    names.push({ name: team.name, ours: true });
    seen.add(team.name.toLowerCase());
  }
  for (const raw of Array.isArray(body.participants) ? body.participants : []) {
    const n = typeof raw === "string" ? raw.trim().slice(0, 40) : "";
    if (n && !seen.has(n.toLowerCase())) {
      seen.add(n.toLowerCase());
      names.push({ name: n, ours: false });
    }
  }
  if (names.length < 2) return badRequest("Il faut au moins deux équipes");
  if (names.length > MAX_PARTICIPANTS) return badRequest(`${MAX_PARTICIPANTS} équipes au maximum`);
  if (body.seeding === "random") {
    for (let i = names.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [names[i], names[j]] = [names[j], names[i]];
    }
  }
  let participants: Participant[] = names.map((p, i) => ({ id: `p${i + 1}`, ...p }));
  let matches: TMatch[];
  if (format === "groups") {
    const groups = Math.round(Number(body.groups));
    const qualified = Math.round(Number(body.qualified));
    if (!(groups >= 2 && groups <= 8)) return badRequest("De 2 à 8 poules");
    if (participants.length < groups * 2) return badRequest("Il faut au moins deux équipes par poule");
    if (!(qualified >= 1 && qualified <= Math.floor(participants.length / groups))) return badRequest("Nombre de qualifiés par poule invalide");
    ({ participants, matches } = buildGroups(participants, groups, qualified));
  } else {
    matches = format === "league" ? buildLeague(participants) : format === "double" ? buildDouble(participants) : buildSingle(participants);
  }
  const startsOn = typeof body.starts_on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.starts_on) ? body.starts_on : null;

  const res = db()
    .prepare("INSERT INTO tournaments (workspace_id, name, game, format, best_of, team_id, starts_on, participants, matches) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(ws, name, game, format, bestOf, team?.id ?? null, startsOn, JSON.stringify(participants), JSON.stringify(matches));
  return Response.json(getTournament(Number(res.lastInsertRowid), ws), { status: 201 });
}
