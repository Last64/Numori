import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Player } from "../db";
import type { GameConfig } from "../games";
import { normalize } from "../text";

/**
 * Lecture d'une capture de scoreboard de fin de partie par Claude (vision + sortie structurée).
 * Claude lit le tableau ; le serveur relie ensuite chaque ligne à un joueur de l'équipe.
 * Config : ANTHROPIC_API_KEY dans le .env du serveur (web/.env.local en local).
 */

export const scoreboardAiConfigured = () => !!process.env.ANTHROPIC_API_KEY;

// modèle actuel recommandé ; le repli « default » prend le relais si une requête est refusée
const MODEL = "claude-opus-5-5";

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Le schéma que Claude doit remplir : les colonnes viennent de la config du jeu */
function schemaFor(game: GameConfig) {
  const statKeys = game.stats.map((f) => f.key) as [string, ...string[]];
  return z.object({
    is_scoreboard: z.boolean().describe("true si l'image est bien un tableau des scores de fin de partie lisible"),
    map: z.string().nullable().describe("Nom de la map ou du terrain affiché, sinon null"),
    teams: z
      .array(z.object({ group: z.enum(["A", "B"]), rounds_won: z.number().int().nullable() }))
      .describe("Score de chaque équipe (rounds, buts ou manches gagnés), si affiché"),
    players: z.array(
      z.object({
        name: z.string().describe("Pseudo exactement comme affiché, sans le #tag"),
        group: z.enum(["A", "B"]).describe("A = l'équipe affichée en premier (en haut ou à gauche), B = l'autre"),
        pick: z.string().nullable().describe(game.pick ? `${game.pick.label} joué, sinon null` : "toujours null"),
        stats: z.array(z.object({ key: z.enum(statKeys), value: z.number() })).describe("Seulement les colonnes réellement lisibles"),
      }),
    ),
  });
}

function instructions(game: GameConfig) {
  const columns = game.stats.map((f) => `- ${f.key} : ${f.label} (${f.short})${f.kind === "pct" ? ", en pourcentage sans le signe %" : ""}`).join("\n");
  const picks = game.pick?.options.length ? `\nValeurs possibles pour pick (${game.pick.label}) : ${game.pick.options.join(", ")}. Les agents peuvent n'apparaître que sous forme d'icône : identifie-les si tu es sûr, sinon null.` : "";
  return `Tu lis la capture d'écran du tableau des scores de fin de partie de ${game.name}.
Recopie fidèlement les valeurs affichées, ligne par ligne, pour tous les joueurs des deux équipes.
Colonnes à extraire (clé : signification) :
${columns}${picks}
Règles :
- Ne devine jamais une valeur illisible ou absente : omets-la (ou null pour pick et map).
- Si les morts, kills et assists apparaissent sous la forme « K / D / A », sépare-les.
- Si l'image n'est pas un tableau des scores, mets is_scoreboard à false et players à [].`;
}

export type ScoreboardRow = { name: string; playerId: number | null; pick?: string; stats: Record<string, number> };
export type ScoreboardReading = { map: string | null; us: number | null; them: number | null; rows: ScoreboardRow[]; others: string[]; warnings: string[] };

const simple = (s: string) => normalize(s).replace(/[^a-z0-9]/g, "");

/** Relie un pseudo lu sur l'image à un joueur (pseudo du site ou partie « pseudo » du Riot ID) */
function matchPlayer(name: string, players: Player[]): Player | null {
  const n = simple(name);
  if (n.length < 2) return null;
  const candidates = (p: Player) => [p.name, p.riot_id?.split("#")[0] ?? ""].map(simple).filter((x) => x.length >= 2);
  return (
    players.find((p) => candidates(p).includes(n)) ??
    // pseudo tronqué à l'affichage (« Zephyrrr… ») ou préfixe de team
    players.find((p) => candidates(p).some((c) => c.length >= 4 && n.length >= 4 && (c.startsWith(n) || n.startsWith(c) || n.endsWith(c)))) ??
    null
  );
}

export class ScoreboardError extends Error {}

export async function readScoreboard(image: { data: string; type: ImageType }, game: GameConfig, players: Player[]): Promise<ScoreboardReading> {
  const client = new Anthropic();
  let response;
  try {
    response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: betaZodOutputFormat(schemaFor(game)) },
      system: instructions(game),
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: image.type, data: image.data } },
            { type: "text", text: "Voici le tableau des scores. Extrais-le." },
          ],
        },
      ],
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new ScoreboardError("La lecture des captures est indisponible (clé refusée), réessaie plus tard");
    if (err instanceof Anthropic.RateLimitError) throw new ScoreboardError("Trop de lectures en même temps, réessaie dans une minute");
    if (err instanceof Anthropic.BadRequestError) throw new ScoreboardError(`Image refusée : ${err.message}`);
    if (err instanceof Anthropic.APIError) throw new ScoreboardError(`Lecture de l'image impossible (erreur ${err.status})`);
    throw new ScoreboardError(`Le service de lecture ne répond pas (${(err as Error).message})`);
  }
  if (response.stop_reason === "refusal") throw new ScoreboardError("Cette image n'a pas pu être lue");
  if (response.stop_reason === "max_tokens") throw new ScoreboardError("Lecture incomplète : réessaie avec une capture recadrée sur le tableau");
  const out = response.parsed_output;
  if (!out) throw new ScoreboardError("La lecture n'a pas donné un résultat exploitable");
  if (!out.is_scoreboard || !out.players.length) throw new ScoreboardError("Ce n'est pas un tableau des scores lisible : prends une capture de l'écran de fin de partie");

  // notre équipe = le groupe où l'on reconnaît le plus de nos joueurs
  const withMatch = out.players.map((p) => ({ ...p, player: matchPlayer(p.name, players) }));
  const count = (g: "A" | "B") => withMatch.filter((p) => p.group === g && p.player).length;
  const ours: "A" | "B" = count("B") > count("A") ? "B" : "A";
  const warnings: string[] = [];
  if (!count(ours)) warnings.push("Aucun pseudo reconnu : associe les lignes aux joueurs à la main, et vérifie qu'on a choisi la bonne équipe.");

  const seen = new Set<number>();
  const rows: ScoreboardRow[] = withMatch
    .filter((p) => p.group === ours)
    .map((p) => {
      const stats: Record<string, number> = {};
      for (const s of p.stats) if (Number.isFinite(s.value) && s.value >= 0) stats[s.key] = Math.round(s.value);
      const id = p.player && !seen.has(p.player.id) ? p.player.id : null;
      if (id) seen.add(id);
      const pick = p.pick && (!game.pick?.options.length || game.pick.options.includes(p.pick)) ? p.pick : undefined;
      return { name: p.name, playerId: id, ...(pick ? { pick } : {}), stats };
    });
  const score = (g: "A" | "B") => out.teams.find((t) => t.group === g)?.rounds_won ?? null;
  const map = out.map ? (game.maps.find((m) => m.toLowerCase() === out.map!.toLowerCase()) ?? out.map) : null;
  return { map, us: score(ours), them: score(ours === "A" ? "B" : "A"), rows, others: withMatch.filter((p) => p.group !== ours).map((p) => p.name), warnings };
}
