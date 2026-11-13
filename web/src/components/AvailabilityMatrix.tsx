"use client";

import { Siren } from "lucide-react";
import { AvailabilityIcon, EventTypeIcon } from "@/components/icons";
import { useState } from "react";
import { useDiscordMessage } from "@/components/DiscordActions";
import { GameBadge } from "@/components/GameSelect";
import RosterMeter from "@/components/RosterMeter";
import { api } from "@/lib/api";
import { AVAILABILITY, type AvailabilityStatus } from "@/lib/constants";
import { fmtDayShort, fmtTime } from "@/lib/dates";
import { gameOfTeam } from "@/lib/games";
import { AVAILABILITY_INFO, EVENT_TYPE_INFO } from "@/lib/labels";
import { canCallSub, rosterStatus } from "@/lib/models";
import type { EventWithDetails, TeamWithPlayers } from "@/lib/queries";

/** Un clic fait tourner : (rien) → Dispo → Incertain → Absent → Remplaçant → Dispo… */
const nextStatus = (s: AvailabilityStatus | undefined): AvailabilityStatus => (s ? AVAILABILITY[(AVAILABILITY.indexOf(s) + 1) % AVAILABILITY.length] : "YES");

/** Grille joueurs × événements d'une équipe, avec le roster prêt ou non pour chaque créneau */
export default function AvailabilityMatrix({
  teams,
  events,
  onChanged,
  onOpen,
}: {
  teams: TeamWithPlayers[];
  events: EventWithDetails[];
  onChanged: () => void;
  onOpen: (e: EventWithDetails) => void;
}) {
  const [teamId, setTeamId] = useState<number | undefined>(teams[0]?.id);
  const [saving, setSaving] = useState<string | null>(null);
  const team = teams.find((t) => t.id === teamId) ?? teams[0];
  if (!team) return <p className="card p-8 text-center text-gray-400">Aucune équipe sur ce jeu.</p>;

  const game = gameOfTeam(team.game);
  const columns = events.filter((e) => e.team_id === team.id).sort((a, b) => a.start_at.localeCompare(b.start_at));
  const players = [...team.players].sort((a, b) => a.is_sub - b.is_sub || a.name.localeCompare(b.name));

  async function cycle(e: EventWithDetails, playerId: number) {
    const current = e.availability.find((a) => a.player_id === playerId)?.status;
    setSaving(`${e.id}:${playerId}`);
    try {
      await api(`/api/events/${e.id}/availability`, { method: "PUT", json: { playerId, status: nextStatus(current) } });
      onChanged();
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        {teams.map((t) => (
          <button
            key={t.id}
            onClick={() => setTeamId(t.id)}
            className={`flex items-center gap-2 rounded-md border px-3 py-1 text-sm transition ${t.id === team.id ? "border-line-strong bg-raised" : "border-line text-gray-400 hover:text-white"}`}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} />
            {t.name}
          </button>
        ))}
        <span className="ml-auto flex flex-wrap gap-3 text-xs text-gray-400">
          {AVAILABILITY.map((s) => (
            <span key={s}>
              <AvailabilityIcon status={s} /> {AVAILABILITY_INFO[s].short}
            </span>
          ))}
        </span>
      </div>

      {!columns.length ? (
        <p className="p-8 text-center text-sm text-gray-500">Aucun événement pour {team.name} sur cette période.</p>
      ) : !players.length ? (
        <p className="p-8 text-center text-sm text-gray-500">
          Ajoute des joueurs à {team.name} dans l&apos;onglet <a href="/equipes" className="text-accent underline">Équipes</a>.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-collapse text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-surface p-3 text-left align-bottom">
                  <GameBadge game={game} />
                </th>
                {columns.map((e) => {
                  const info = EVENT_TYPE_INFO[e.type];
                  return (
                    <th key={e.id} className="min-w-32 border-l border-line p-2 text-left align-bottom font-normal">
                      <button onClick={() => onOpen(e)} className="w-full rounded-lg p-1.5 text-left transition hover:bg-raised">
                        <div className="text-[11px] text-gray-500 first-letter:uppercase">
                          {fmtDayShort(new Date(e.start_at))} · {fmtTime(new Date(e.start_at))}
                        </div>
                        <div className="text-[11px] font-medium" style={{ color: info.color }}>
                          <EventTypeIcon type={e.type} /> {info.label}
                        </div>
                        <div className="truncate font-semibold">{e.title}</div>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.id} className="border-t border-line">
                  <td className="sticky left-0 z-10 whitespace-nowrap bg-surface px-3 py-2">
                    <span className="font-medium">{p.name}</span>
                    {p.role && <span className="ml-1.5 text-xs text-gray-500">{p.role}</span>}
                    {p.is_sub === 1 && <span className="ml-1.5 rounded bg-violet/20 px-1 text-[10px] font-bold text-violet">SUB</span>}
                  </td>
                  {columns.map((e) => {
                    const s = e.availability.find((a) => a.player_id === p.id)?.status;
                    const info = s && AVAILABILITY_INFO[s];
                    return (
                      <td key={e.id} className="border-l border-line p-1">
                        <button
                          onClick={() => cycle(e, p.id)}
                          disabled={saving === `${e.id}:${p.id}`}
                          title={`${p.name} : ${info ? info.label : "pas de réponse"} (clic pour changer)`}
                          className="flex h-9 w-full items-center justify-center gap-1.5 rounded-md text-xs font-medium transition hover:brightness-125 disabled:opacity-50"
                          style={info ? { background: `color-mix(in oklab, ${info.color} 13%, var(--surface))`, color: info.color } : { background: "var(--sunken)", color: "#6b7280" }}
                        >
                          {info ? (
                            <>
                              <AvailabilityIcon status={s!} colored={false} /> <span className="hidden sm:inline">{info.short}</span>
                            </>
                          ) : (
                            "—"
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-line-strong">
                <td className="sticky left-0 z-10 bg-surface px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-gray-400">Roster</td>
                {columns.map((e) => {
                  const roster = rosterStatus(game, e.details, team.players, e.availability);
                  return (
                    <td
                      key={e.id}
                      className="border-l border-line p-2 transition"
                      style={{ background: roster.complete ? "rgb(34 197 94 / 0.12)" : undefined }}
                    >
                      <div className="flex flex-col items-start gap-1.5">
                        <RosterMeter roster={roster} compact />
                        {canCallSub(e, roster) && <SubCallButton eventId={e.id} hasWebhook={!!team.discord_webhook} />}
                      </div>
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

function SubCallButton({ eventId, hasWebhook }: { eventId: number; hasWebhook: boolean }) {
  const { run, status, busy } = useDiscordMessage(eventId);
  return (
    <>
      <button onClick={() => run("sub", hasWebhook)} disabled={busy} className="rounded-md bg-red-500/80 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-500">
        <Siren className="inline h-3 w-3" aria-hidden /> Appel sub
      </button>
      {status && <span className={`text-[10px] ${!status.startsWith("Erreur") ? "text-accent" : "text-red-400"}`}>{status}</span>}
    </>
  );
}
