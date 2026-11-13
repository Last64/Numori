import { fieldsFor, getGame } from "./games";
import { EVENT_TYPE_INFO } from "./labels";
import type { EventWithDetails } from "./queries";

/** Format iCalendar (RFC 5545), lu par Google Agenda, Apple Calendrier et Outlook */

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

const escape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Les lignes de plus de 75 octets sont repliées (suite précédée d'un espace) */
function fold(line: string) {
  const bytes = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (bytes.encode(cur + ch).length > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export function toIcs(events: EventWithDetails[], calendarName = "Numori") {
  const now = stamp(new Date().toISOString());
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Numori//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${escape(calendarName)}`];
  for (const e of events) {
    const t = EVENT_TYPE_INFO[e.type];
    const game = getGame(e.game);
    const description = [
      `${t.label} · ${e.team.name}${game.id !== "global" ? ` · ${game.name}` : ""}`,
      e.opponent && `Adversaire : ${e.opponent}`,
      // le mot de passe du serveur ne sort pas du site
      ...fieldsFor(game, e.type)
        .filter((f) => f.kind !== "secret" && e.details[f.key] !== undefined)
        .map((f) => {
          const v = e.details[f.key];
          return `${f.label} : ${Array.isArray(v) ? v.join(", ") : v === true ? "oui" : v}`;
        }),
      e.notes,
    ]
      .filter(Boolean)
      .join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:event-${e.id}@planning-esport`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(e.start_at)}`,
      `DTEND:${stamp(e.end_at)}`,
      `SUMMARY:${escape(`[${e.team.name}] ${e.title}`)}`,
      `DESCRIPTION:${escape(description)}`,
      `CATEGORIES:${escape(t.label)}`,
    );
    if (e.location) lines.push(`LOCATION:${escape(e.location)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
