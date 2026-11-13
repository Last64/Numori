"use client";

import { GameBadge } from "@/components/GameSelect";
import RosterMeter from "@/components/RosterMeter";
import { ResultBadge } from "@/components/ScrimLog";
import { fmtTime } from "@/lib/dates";
import { getGame } from "@/lib/games";
import { EVENT_TYPE_INFO } from "@/lib/labels";
import type { RosterStatus } from "@/lib/models";
import type { EventWithDetails } from "@/lib/queries";

export default function EventCard({
  event,
  roster,
  compact,
  onClick,
}: {
  event: EventWithDetails;
  roster?: RosterStatus;
  compact?: boolean;
  onClick: () => void;
}) {
  const info = EVENT_TYPE_INFO[event.type];
  const game = getGame(event.game);
  const start = new Date(event.start_at);
  const end = new Date(event.end_at);

  // liseré gauche : la couleur du jeu (gris pour les événements sans jeu)
  const edge = game.id !== "global" ? game.color : "var(--line-strong)";

  if (compact) {
    return (
      <button
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        className="flex w-full items-center gap-1.5 truncate rounded-sm border border-line bg-raised py-0.5 pl-1.5 pr-1 text-left text-xs transition-colors hover:border-line-strong"
        style={{ borderLeft: `3px solid ${edge}` }}
        title={`${event.team.name} · ${info.label} · ${event.title}${roster ? ` · ${roster.ready}/${roster.required} prêts` : ""}`}
      >
        <span className="font-mono text-[11px] tabular-nums text-muted">{fmtTime(start)}</span>
        <span className="truncate text-foreground">{event.title}</span>
        {roster && <span className={`ml-auto h-1.5 w-1.5 shrink-0 rounded-full ${roster.complete ? "bg-green-500" : "bg-red-500"}`} aria-hidden />}
      </button>
    );
  }

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="w-full rounded-md border border-line bg-raised py-2 pl-2.5 pr-2 text-left transition-colors hover:border-line-strong hover:bg-[#232834]"
      style={{ borderLeft: `3px solid ${edge}` }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-foreground">
          {fmtTime(start)}
          <span className="text-subtle">–{fmtTime(end)}</span>
        </span>
        {game.id !== "global" && <GameBadge game={game} />}
      </div>
      <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-medium uppercase leading-tight tracking-[0.04em] text-muted">
        <span className="h-1.5 w-1.5 shrink-0 rounded-[1px]" style={{ background: info.color }} aria-hidden />
        <span className="truncate" title={info.label}>
          {info.label}
        </span>
      </div>
      <div className="mt-1 text-sm font-medium leading-snug text-foreground">{event.title}</div>
      {event.opponent && <div className="truncate text-xs text-muted">vs {event.opponent}</div>}
      <div className="mt-1 flex items-center gap-1.5 truncate text-xs text-subtle">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: event.team.color }} aria-hidden />
        {event.team.name}
      </div>
      {(roster || event.result) && (
        <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-line pt-1.5">
          {roster && <RosterMeter roster={roster} compact />}
          {event.result && <ResultBadge result={event.result} />}
        </div>
      )}
    </button>
  );
}
