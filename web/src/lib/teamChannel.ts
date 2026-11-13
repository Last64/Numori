import { getWorkspace } from "./accounts";
import { channelGuild } from "./discordApi";

/**
 * Un salon ne peut être choisi que s'il est sur le serveur Discord relié à l'espace :
 * un club ne peut pas faire poster le bot chez un autre. Renvoie un message d'erreur, ou null si c'est bon.
 */
export async function channelProblem(ws: number, channelId: string): Promise<string | null> {
  if (!/^\d{15,22}$/.test(channelId)) return "Identifiant de salon invalide";
  const guild = getWorkspace(ws)?.discord_guild_id;
  if (!guild) return "Ajoute d'abord le bot Numori à ton serveur Discord";
  let owner: string | null;
  try {
    owner = await channelGuild(channelId);
  } catch {
    return "Discord ne répond pas, réessaie dans un instant";
  }
  return owner === guild ? null : "Ce salon n'est pas sur le serveur Discord de ton club";
}
