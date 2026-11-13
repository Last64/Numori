"use client";

import { MapPin } from "lucide-react";
import { EventTypeIcon } from "@/components/icons";
import { GameBadge } from "@/components/GameSelect";
import RosterMeter from "@/components/RosterMeter";
import { ResultBadge } from "@/components/ScrimLog";
import { COMPETITIVE_TYPES, type EventType } from "@/lib/constants";
import { fmtDayLong, fmtTime, sameDay } from "@/lib/dates";
import { getGame } from "@/lib/games";
import { EVENT_TYPE_INFO } from "@/lib/labels";
import { rosterStatus } from "@/lib/models";
import type { EventWithDetails, TeamWithPlayers } from "@/lib/queries";

/** Timeline chronologique, regroupée par jour */
export default function TimelineView({
  events,
  teams,
  onOpen,
}: {
  events: EventWithDetails[];
  teams: TeamWithPlayers[];
  onOpen: (e: EventWithDetails) => void;
}) {
  if (!events.length) return <p className="card p-10 text-center text-gray-500">Rien de prévu sur cette période.</p>;
  const days: { day: Date; events: EventWithDetails[] }[] = [];
  for (const e of [...events].sort((a, b) => a.start_at.localeCompare(b.start_at))) {
    const d = new Date(e.start_at);
    const last = days[days.length - 1];
    if (last && sameDay(last.day, d)) last.events.push(e);
    else days.push({ day: d, events: [e] });
  }
  const now = new Date();

  return (
    <ol className="relative space-y-6 border-l border-line pl-5 sm:ml-2">
      {days.map(({ day, events }) => {
        const today = sameDay(day, now);
        return (
          <li key={day.toISOString()} className="relative">
            <span className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 ${today ? "border-accent bg-accent" : "border-gray-600 bg-background"}`} />
            <h3 className={`font-display text-sm font-semibold first-letter:uppercase ${today ? "text-accent" : "text-gray-300"}`}>
              {today ? "Aujourd'hui · " : ""}
              {fmtDayLong(day)}
            </h3>
            <div className="mt-2 space-y-2">
              {events.map((e) => {
                const info = EVENT_TYPE_INFO[e.type];
                const game = getGame(e.game);
                const team = teams.find((t) => t.id === e.team_id);
                const roster = team && team.players.length ? rosterStatus(game, e.details, team.players, e.availability) : null;
                const past = new Date(e.end_at) < now;
                const needsLog = past && !e.result && (COMPETITIVE_TYPES as readonly EventType[]).includes(e.type);
                const maps = Array.isArray(e.details.maps) ? e.details.maps : [];
                return (
                  <button
                    key={e.id}
                    onClick={() => onOpen(e)}
                    className={`card flex w-full flex-wrap items-center gap-x-4 gap-y-2 border-l-4 p-3 text-left transition hover:border-line-strong sm:flex-nowrap ${past ? "opacity-70" : ""}`}
                    style={{ borderLeftColor: info.color }}
                  >
                    <div className="w-24 shrink-0 text-sm">
                      <div className="font-semibold">{fmtTime(new Date(e.start_at))}</div>
                      <div className="text-xs text-gray-500">jusqu&apos;à {fmtTime(new Date(e.end_at))}</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <GameBadge game={game} />
                        <span className="text-xs font-medium" style={{ color: info.color }}>
                          <EventTypeIcon type={e.type} /> {info.label}
                        </span>
                        {e.result && <ResultBadge result={e.result} />}
                        {needsLog && <span className="rounded bg-accent/15 px-1.5 py-px text-[10px] font-bold text-accent">Compte-rendu à remplir</span>}
                      </div>
                      <div className="mt-0.5 truncate font-semibold">{e.title}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-400">
                        <span className="flex items-center gap-1">
                          <span className="h-2 w-2 rounded-full" style={{ background: e.team.color }} />
                          {e.team.name}
                        </span>
                        {typeof e.details.format === "string" && <span>· {e.details.format}</span>}
                        {maps.length > 0 && <span>· {maps.join(", ")}</span>}
                        {e.location && <span className="inline-flex items-center gap-1">· <MapPin className="h-3 w-3" aria-hidden /> {e.location}</span>}
                      </div>
                    </div>
                    {roster && <RosterMeter roster={roster} />}
                  </button>
                );
              })}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
