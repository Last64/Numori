import { BOARD_GAMES, LOL_MAP, type BoardContent, type BoardGame } from "./boardModel";
import { valorantContent } from "./valorantContent";

/**
 * Images et listes pour les tableaux de strat, gardées 24 h en mémoire.
 * - Valorant : valorant-api.com
 * - LoL : Data Dragon (CDN officiel de Riot)
 * - CS2 : radars extraits des fichiers du jeu (github.com/MurkyYT/cs2-map-icons)
 */

const TTL_MS = 24 * 3600_000;
const cache = globalThis as unknown as { __boardContent?: Partial<Record<BoardGame, { at: number; data: BoardContent }>> };

/** Nom de fichier du radar CS2 de chaque map */
export const CS2_RADARS: Record<string, string> = {
  Ancient: "de_ancient",
  Anubis: "de_anubis",
  Dust2: "de_dust2",
  Inferno: "de_inferno",
  Mirage: "de_mirage",
  Nuke: "de_nuke",
  Overpass: "de_overpass",
  Train: "de_train",
};

const LOL_TAGS: Record<string, string> = {
  Assassin: "Assassin",
  Fighter: "Combattant",
  Mage: "Mage",
  Marksman: "Tireur",
  Support: "Support",
  Tank: "Tank",
};

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${new URL(url).hostname} a répondu ${res.status}`);
  return (await res.json()) as T;
}

async function load(game: BoardGame): Promise<BoardContent> {
  if (game === "valorant") {
    const v = await valorantContent();
    return { game, maps: v.maps, units: v.agents };
  }
  if (game === "lol") {
    // les images Data Dragon sont rangées par version du jeu
    const version = (await getJson<string[]>("https://ddragon.leagueoflegends.com/api/versions.json"))[0];
    const champs = await getJson<{ data: Record<string, { id: string; name: string; tags: string[] }> }>(
      `https://ddragon.leagueoflegends.com/cdn/${version}/data/fr_FR/champion.json`,
    );
    return {
      game,
      maps: [{ name: LOL_MAP, icon: `/api/lol/img/cdn/${version}/img/map/map11.png` }],
      units: Object.values(champs.data)
        .map((c) => ({
          id: c.id,
          name: c.name,
          role: LOL_TAGS[c.tags[0]] ?? c.tags[0] ?? "",
          icon: `/api/lol/img/cdn/${version}/img/champion/${c.id}.png`,
          abilities: [],
        }))
        .sort((a, b) => a.name.localeCompare(b.name, "fr")),
    };
  }
  return { game, maps: BOARD_GAMES.cs2.maps.filter((m) => CS2_RADARS[m]).map((m) => ({ name: m, icon: `/api/cs2/img/${m}` })), units: [] };
}

export async function boardContent(game: BoardGame): Promise<BoardContent> {
  const store = (cache.__boardContent ??= {});
  const hit = store[game];
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;
  const data = await load(game);
  store[game] = { at: Date.now(), data };
  return data;
}
