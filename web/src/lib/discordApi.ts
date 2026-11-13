/**
 * Appels à l'API Discord avec le jeton du bot (DISCORD_TOKEN), pour lister les salons du serveur d'un club
 * et vérifier qu'un salon lui appartient bien.
 */
const API = "https://discord.com/api/v10";

export type DiscordChannel = { id: string; name: string; category: string | null };

async function bot<T>(path: string): Promise<T | null> {
  const token = process.env.DISCORD_TOKEN;
  if (!token) return null;
  const res = await fetch(API + path, { headers: { authorization: `Bot ${token}` }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (res.status === 403 || res.status === 404) return null;
  if (!res.ok) throw new Error(`Discord ne répond pas (${res.status})`);
  return (await res.json()) as T;
}

type RawChannel = { id: string; name: string; type: number; parent_id: string | null; position: number; guild_id?: string };

/** Salons textuels et d'annonces du serveur, rangés comme dans Discord ; null si le bot n'y est plus */
export async function guildTextChannels(guildId: string): Promise<DiscordChannel[] | null> {
  const all = await bot<RawChannel[]>(`/guilds/${guildId}/channels`);
  if (!all) return null;
  const categories = new Map(all.filter((c) => c.type === 4).map((c) => [c.id, c]));
  return all
    .filter((c) => c.type === 0 || c.type === 5)
    .sort((a, b) => {
      const pa = a.parent_id ? (categories.get(a.parent_id)?.position ?? 0) : -1;
      const pb = b.parent_id ? (categories.get(b.parent_id)?.position ?? 0) : -1;
      return pa - pb || a.position - b.position;
    })
    .map((c) => ({ id: c.id, name: c.name, category: c.parent_id ? (categories.get(c.parent_id)?.name ?? null) : null }));
}

/** Le serveur d'un salon, si le bot le voit */
export async function channelGuild(channelId: string): Promise<string | null> {
  const c = await bot<RawChannel>(`/channels/${channelId}`);
  return c?.guild_id ?? null;
}
