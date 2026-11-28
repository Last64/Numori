import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from "discord.js";

// mêmes types et couleurs que web/src/lib/labels.ts
export const EVENT_TYPES = {
  MATCH: { label: "Match officiel", color: 0xd9589c },
  TOURNAMENT: { label: "Tournoi / Qualif", color: 0xc9d1e3 },
  SCRIM: { label: "Scrim", color: 0x2fb3a3 },
  TRAINING: { label: "Entraînement", color: 0x6aa84f },
  VOD_REVIEW: { label: "VOD review / Théorie", color: 0x4bb7d8 },
  PHYSICAL: { label: "Prépa physique", color: 0xa3c45a },
  MEETING: { label: "Réunion", color: 0x8a93c2 },
  OTHER: { label: "Autre", color: 0x64748b },
};

const unix = (iso) => Math.floor(new Date(iso).getTime() / 1000);

/** Adresse du site dans les liens postés sur Discord */
export const SITE_URL = (process.env.PUBLIC_URL ?? process.env.API_URL ?? "http://localhost:3000").replace(/\/$/, "");
// Discord refuse les boutons-liens vers une adresse locale
const PUBLIC_SITE = !/localhost|127\.0\.0\.1/.test(SITE_URL);

/**
 * Le rappel posté dans le salon de l'équipe : les joueurs convoqués sont mentionnés,
 * avec l'heure, le type, l'adversaire et les détails remplis sur le site (maps, format, side…).
 * Les balises <t:…> s'affichent dans le fuseau de chaque membre Discord.
 */
export function reminderMessage(e) {
  const t = EVENT_TYPES[e.type] ?? EVENT_TYPES.OTHER;
  const ping = e.called.filter((p) => p.discord_id).map((p) => p.discord_id);
  const unlinked = e.called.filter((p) => !p.discord_id).map((p) => p.name);
  const start = unix(e.start_at);

  const lines = [`**${t.label}** <t:${start}:R> : ${e.title}`];
  if (ping.length) lines.unshift(ping.map((id) => `<@${id}>`).join(" "));
  if (unlinked.length) lines.push(`Aussi convoqués : ${unlinked.join(", ")}`);

  const embed = new EmbedBuilder()
    .setColor(t.color)
    .setTitle(e.title)
    .setDescription(`<t:${start}:F> - <t:${unix(e.end_at)}:t>`)
    .addFields({ name: "Équipe", value: e.team.name, inline: true }, { name: "Type", value: t.label, inline: true });
  if (e.opponent) embed.addFields({ name: "Adversaire", value: e.opponent, inline: true });
  for (const f of e.facts ?? []) embed.addFields({ name: f.label, value: f.value.slice(0, 1000), inline: f.value.length < 40 });
  if (e.location) embed.addFields({ name: "Lieu", value: e.location.slice(0, 1000) });
  if (e.notes) embed.addFields({ name: "Notes", value: e.notes.slice(0, 1000) });
  if (e.pending?.length) embed.addFields({ name: "Pas encore répondu", value: e.pending.join(", ").slice(0, 1000) });

  const components = PUBLIC_SITE
    ? [new ActionRowBuilder().addComponents(new ButtonBuilder().setURL(`${SITE_URL}/matchs/${e.id}`).setLabel("Voir sur Numori").setStyle(ButtonStyle.Link))]
    : [];
  return { content: lines.join("\n"), embeds: [embed], components, allowedMentions: { users: ping } };
}

/**
 * Relance de la veille : seuls les joueurs convoqués qui n'ont pas encore répondu sont mentionnés,
 * en un message court (le détail complet arrive avec le rappel d'une heure avant).
 */
export function nudgeMessage(e) {
  const t = EVENT_TYPES[e.type] ?? EVENT_TYPES.OTHER;
  const ping = e.pending.filter((p) => p.discord_id).map((p) => p.discord_id);
  const unlinked = e.pending.filter((p) => !p.discord_id).map((p) => p.name);
  const who = [...ping.map((id) => `<@${id}>`), ...unlinked].join(" ");
  const lines = [`${who} : **${t.label}** <t:${unix(e.start_at)}:R> (${e.title}, ${e.team.name}). Vous n'avez pas encore répondu : dites si vous êtes là.`];
  const components = PUBLIC_SITE
    ? [new ActionRowBuilder().addComponents(new ButtonBuilder().setURL(`${SITE_URL}/joueur`).setLabel("Répondre sur Numori").setStyle(ButtonStyle.Link))]
    : [];
  return { content: lines.join("\n").slice(0, 2000), components, allowedMentions: { users: ping } };
}

const clock = (sec) => {
  const t = Math.floor(sec);
  const h = Math.floor(t / 3600);
  const mm = String(Math.floor((t % 3600) / 60)).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(t % 60).padStart(2, "0")}`;
};

/** Remarque de VOD review qui mentionne des joueurs : qui, à quel moment, et un bouton qui ouvre la vidéo à ce moment */
export function vodMentionMessage(m) {
  const ping = m.players.filter((p) => p.discord_id).map((p) => p.discord_id);
  const at = clock(m.at);
  const content = `${ping.map((id) => `<@${id}>`).join(" ")} VOD « ${m.title} » à **${at}** (${m.author}) : ${m.text}`.slice(0, 2000);
  const components = PUBLIC_SITE
    ? [new ActionRowBuilder().addComponents(new ButtonBuilder().setURL(`${SITE_URL}/vod/${m.vod_id}?at=${Math.floor(m.at)}`).setLabel(`Voir à ${at}`).setStyle(ButtonStyle.Link))]
    : [];
  return { content, components, allowedMentions: { users: ping } };
}
