import { Client, Events, GatewayIntentBits, MessageFlags } from "discord.js";
import * as api from "./api.js";
import { nudgeMessage, reminderMessage, SITE_URL, vodMentionMessage } from "./format.js";

/**
 * Le bot ne fait qu'une chose : avant chaque événement, il envoie un ping aux joueurs convoqués dans le salon de l'équipe
 * (la veille, seulement à ceux qui n'ont pas répondu)
 * (heure, type, adversaire, maps…). Il sert tous les clubs : chaque équipe indique son salon sur le site.
 * Tout le reste (planning, dispos, strats) se fait sur le site.
 */

const REMINDER_MINUTES = Number(process.env.REMINDER_MINUTES) || 60;

if (!process.env.DISCORD_TOKEN || !process.env.BOT_API_KEY) {
  console.error("DISCORD_TOKEN et BOT_API_KEY doivent être définis dans bot/.env");
  process.exit(2);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

// un rappel qu'on ne peut pas poster est noté une seule fois dans le journal (le bot repasse toutes les minutes)
const skipped = new Set();
function skip(e, reason) {
  if (skipped.has(e.id)) return;
  skipped.add(e.id);
  console.error(`Rappel non envoyé pour l'événement #${e.id} (équipe ${e.team.name}) : ${reason}`);
}

async function sendReminders() {
  const events = await api.dueReminders(REMINDER_MINUTES);
  for (const e of events) {
    if (!e.team.discord_channel_id) {
      skip(e, "aucun salon choisi pour l'équipe");
      continue;
    }
    try {
      const channel = await client.channels.fetch(e.team.discord_channel_id);
      if (!channel?.isSendable()) {
        skip(e, "le salon choisi n'accepte pas de messages");
        continue;
      }
      await channel.send(reminderMessage(e));
      await api.ackReminder(e.id);
    } catch (err) {
      console.error(`Rappel impossible pour l'événement #${e.id} :`, err.message);
    }
  }
}

// la veille : on relance ceux qui n'ont pas répondu (une fois par événement, le site tient le compte)
async function sendNudges() {
  for (const e of await api.dueNudges()) {
    try {
      const channel = await client.channels.fetch(e.team.discord_channel_id);
      if (!channel?.isSendable()) continue;
      await channel.send(nudgeMessage(e));
      await api.ackNudge(e.id);
    } catch (err) {
      console.error(`Relance impossible pour l'événement #${e.id} :`, err.message);
    }
  }
}

// VOD review : un joueur mentionné sur un moment de la vidéo est prévenu dans le salon de l'équipe
async function sendVodMentions() {
  for (const m of await api.dueVodMentions()) {
    try {
      const channel = await client.channels.fetch(m.team.discord_channel_id);
      if (!channel?.isSendable()) continue;
      await channel.send(vodMentionMessage(m));
      await api.ackVodMention(m.id);
    } catch (err) {
      console.error(`Mention de VOD impossible (#${m.id}) :`, err.message);
    }
  }
}

// anciens boutons et commandes encore visibles sur Discord : on renvoie vers le site
client.on(Events.InteractionCreate, async (i) => {
  if (!i.isRepliable()) return;
  await i
    .reply({ content: `Tout se fait maintenant sur Numori : ${SITE_URL}`, flags: MessageFlags.Ephemeral })
    .catch(() => {});
});

// coupures réseau vers Discord : on les note, discord.js se reconnecte tout seul
client.on(Events.Error, (err) => console.error("Discord :", err.message));
client.on(Events.ShardError, (err) => console.error("Connexion Discord perdue :", err.message));
client.on(Events.ShardReconnecting, () => console.log("Reconnexion à Discord…"));

client.once(Events.ClientReady, (c) => {
  console.log(`Bot connecté en tant que ${c.user.tag}`);
  const tick = () => {
    sendReminders().catch((err) => console.error("Rappels :", err.message));
    sendNudges().catch((err) => console.error("Relances :", err.message));
    sendVodMentions().catch((err) => console.error("Mentions VOD :", err.message));
  };
  tick();
  setInterval(tick, 60_000);
});

client.login(process.env.DISCORD_TOKEN);
