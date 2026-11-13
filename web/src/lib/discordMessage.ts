import { fieldsFor, getGame } from "./games";
import { AVAILABILITY_INFO, EVENT_TYPE_INFO } from "./labels";
import type { RosterStatus } from "./models";
import type { EventWithDetails } from "./queries";

const unix = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);

/** Les détails remplis (maps, format, side…) ; le mot de passe du serveur n'est jamais recopié */
export function detailFacts(e: EventWithDetails) {
  return fieldsFor(getGame(e.game), e.type)
    .filter((f) => f.kind !== "secret" && e.details[f.key] !== undefined && e.details[f.key] !== false && !(Array.isArray(e.details[f.key]) && !(e.details[f.key] as unknown[]).length))
    .map((f) => {
      const v = e.details[f.key];
      return { label: f.label, value: v === true ? "oui" : Array.isArray(v) ? v.join(", ") : String(v) };
    });
}

function detailLines(e: EventWithDetails) {
  return detailFacts(e).map((f) => `> **${f.label}** : ${f.value}`);
}

/**
 * Message prêt à coller dans Discord, ou à envoyer par webhook.
 * Les balises <t:…> s'affichent dans le fuseau de chaque membre.
 */
export function announceMessage(e: EventWithDetails, roster?: RosterStatus) {
  const t = EVENT_TYPE_INFO[e.type];
  const game = getGame(e.game);
  const lines = [
    `## ${e.title}`,
    `**${e.team.name}**${game.id !== "global" ? ` · ${game.name}` : ""} · ${t.label}`,
    `**Quand** : <t:${unix(e.start_at)}:F> - <t:${unix(e.end_at)}:t> (<t:${unix(e.start_at)}:R>)`,
  ];
  if (e.opponent) lines.push(`**Adversaire** : ${e.opponent}`);
  if (e.location) lines.push(`**Lieu** : ${e.location}`);
  lines.push(...detailLines(e));
  if (e.notes) lines.push("", e.notes.slice(0, 800));
  if (e.availability.length) {
    lines.push("");
    for (const s of ["YES", "MAYBE", "SUB", "NO"] as const) {
      const names = e.availability.filter((a) => a.status === s).map((a) => a.player_name);
      if (names.length) lines.push(`**${AVAILABILITY_INFO[s].short}** : ${names.join(", ")}`);
    }
  }
  if (e.pending.length) lines.push(`**En attente** : ${e.pending.map((p) => p.name).join(", ")}`);
  if (roster) lines.push(`**Roster** : ${roster.ready}/${roster.required} ${roster.complete ? "(complet)" : "(incomplet)"}`);
  return lines.join("\n");
}

/** Appel aux remplaçants : mentionne ceux qui ont un compte Discord lié */
export function subCallMessage(e: EventWithDetails, roster: RosterStatus) {
  const mentions = roster.subs.map((p) => (p.discord_id ? `<@${p.discord_id}>` : p.name)).join(" ");
  const absent = roster.absentStarters.map((p) => p.name).join(", ");
  return [
    `**Appel sub** · ${e.title} (${e.team.name}) <t:${unix(e.start_at)}:R>`,
    `Absent${roster.absentStarters.length > 1 ? "s" : ""} : ${absent}. Roster : ${roster.ready}/${roster.required}.`,
    mentions ? `${mentions} : qui peut remplacer ? Réponds « Remplaçant » sur ta page de dispos (ton lien perso).` : "Aucun remplaçant dans l'équipe : il faut trouver quelqu'un.",
  ].join("\n");
}

/** IDs Discord mentionnés par l'appel sub (pour que le webhook ne notifie qu'eux) */
export function subMentionIds(roster: RosterStatus) {
  return roster.subs.map((p) => p.discord_id).filter((id): id is string => !!id);
}
