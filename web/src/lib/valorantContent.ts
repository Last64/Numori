import { getGame } from "./games";

/** Contenu Valorant pour le tableau de strat, lu sur valorant-api.com (gratuit, sans clé) et gardé 24 h en mémoire */

export type ValorantAbility = { slot: string; name: string; icon: string };
export type ValorantAgent = { id: string; name: string; role: string; icon: string; abilities: ValorantAbility[] };
export type ValorantMap = { name: string; icon: string };
export type ValorantContent = { maps: ValorantMap[]; agents: ValorantAgent[] };

const API = "https://valorant-api.com/v1";
const TTL_MS = 24 * 3600_000;
const SLOTS = ["Grenade", "Ability1", "Ability2", "Ultimate"];

const cache = globalThis as unknown as { __valorantContent?: { at: number; data: ValorantContent } };

/** https://media.valorant-api.com/agents/… → /api/valorant/img/agents/… */
const relay = (url: string | null | undefined) => (url ? url.replace("https://media.valorant-api.com/", "/api/valorant/img/") : "");

type ApiMap = { displayName: string; displayIcon: string | null; tacticalDescription: string | null };
type ApiAgent = {
  uuid: string;
  displayName: string;
  displayIcon: string;
  role: { displayName: string } | null;
  abilities: { slot: string; displayName: string; displayIcon: string | null }[];
};

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`valorant-api.com a répondu ${res.status}`);
  return ((await res.json()) as { data: T }).data;
}

export async function valorantContent(): Promise<ValorantContent> {
  const hit = cache.__valorantContent;
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;
  const [maps, agents] = await Promise.all([get<ApiMap[]>("/maps?language=fr-FR"), get<ApiAgent[]>("/agents?isPlayableCharacter=true&language=fr-FR")]);
  const pool = getGame("valorant").maps;
  const data: ValorantContent = {
    maps: pool.flatMap((name) => {
      const m = maps.find((x) => x.displayName === name && x.displayIcon && x.tacticalDescription);
      return m ? [{ name, icon: relay(m.displayIcon) }] : [];
    }),
    agents: agents
      .map((a) => ({
        id: a.uuid.toLowerCase(),
        name: a.displayName,
        role: a.role?.displayName ?? "",
        icon: relay(a.displayIcon),
        abilities: SLOTS.flatMap((slot) => {
          const ab = a.abilities.find((x) => x.slot === slot && x.displayIcon);
          return ab ? [{ slot, name: ab.displayName, icon: relay(ab.displayIcon) }] : [];
        }),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "fr")),
  };
  cache.__valorantContent = { at: Date.now(), data };
  return data;
}
