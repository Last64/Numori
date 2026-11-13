import { connection } from "next/server";
import { getWorkspace } from "@/lib/accounts";
import { managerWorkspace, unauthorized } from "@/lib/auth";
import { guildTextChannels, type DiscordChannel } from "@/lib/discordApi";
import { providerConfigured } from "@/lib/oauth";

/**
 * Le serveur Discord relié à l'espace et ses salons, pour choisir le salon d'une équipe dans une liste.
 * `addUrl` : ajouter le bot (ou le rajouter) au serveur du club, en passant par Discord.
 */
export async function GET() {
  await connection();
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const w = getWorkspace(ws)!;
  const addUrl = providerConfigured("discord") ? "/api/auth/discord/start?mode=bot" : null;
  if (!w.discord_guild_id) return Response.json({ addUrl, guild: null, channels: [] });
  let channels: DiscordChannel[] | null = [];
  try {
    channels = await guildTextChannels(w.discord_guild_id);
  } catch {
    channels = [];
  }
  // le bot a été retiré du serveur : il faudra le rajouter
  return Response.json({ addUrl, guild: { name: w.discord_guild_name, present: channels !== null }, channels: channels ?? [] });
}
