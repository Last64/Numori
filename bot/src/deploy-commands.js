import { REST, Routes } from "discord.js";
import { commands } from "./commands.js";

const { DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID } = process.env;
if (!DISCORD_TOKEN || !DISCORD_CLIENT_ID) {
  console.error("DISCORD_TOKEN et DISCORD_CLIENT_ID doivent être définis dans bot/.env");
  process.exit(1);
}

const rest = new REST().setToken(DISCORD_TOKEN);
const body = commands.map((c) => c.toJSON());

// sur un serveur précis, les commandes apparaissent tout de suite ; en global, ça peut prendre jusqu'à une heure
const route = DISCORD_GUILD_ID
  ? Routes.applicationGuildCommands(DISCORD_CLIENT_ID, DISCORD_GUILD_ID)
  : Routes.applicationCommands(DISCORD_CLIENT_ID);

// liste vide : retire les anciennes commandes
await rest.put(route, { body });
console.log(body.length ? `${body.length} commandes enregistrées` : "Commandes retirées de Discord");
console.log(DISCORD_GUILD_ID ? `Serveur ${DISCORD_GUILD_ID}` : "Toutes les commandes globales");
