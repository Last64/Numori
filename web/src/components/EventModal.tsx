"use client";

import { ArrowUpRight, Copy, X } from "lucide-react";
import { AttendanceDot, AvailabilityIcon, EventTypeIcon } from "@/components/icons";
import { useState } from "react";
import DiscordActions from "@/components/DiscordActions";
import GameFields from "@/components/GameFields";
import GameSelect, { GameBadge } from "@/components/GameSelect";
import RosterMeter from "@/components/RosterMeter";
import ScrimLog from "@/components/ScrimLog";
import StratHub from "@/components/StratHub";
import { api } from "@/lib/api";
import { AVAILABILITY, COMPETITIVE_TYPES, EVENT_TYPES, type AvailabilityStatus, type EventType } from "@/lib/constants";
import { fromInputs, toDateInput, toTimeInput } from "@/lib/dates";
import { fieldsFor, gameOfTeam, getGame, sanitizeDetails, teamsPerGame, type EventDetails } from "@/lib/games";
import { AVAILABILITY_INFO, EVENT_TYPE_INFO } from "@/lib/labels";
import { ATTENDANCE, ATTENDANCE_INFO, canCallSub, rosterStatus, type Attendance, type ScrimResult } from "@/lib/models";
import type { StratHub as Hub } from "@/lib/strat";
import type { EventWithDetails, TeamWithPlayers } from "@/lib/queries";

type Props = {
  teams: TeamWithPlayers[];
  event?: EventWithDetails;
  defaultStart?: Date;
  defaultEnd?: Date;
  defaultType?: EventType;
  /** onglet ouvert au départ (ex. « suivi » pour saisir les stats) */
  initialTab?: "infos" | "strat" | "suivi";
  defaultTeamId?: number;
  /** jeu choisi dans le filtre du planning */
  defaultGameId?: string;
  onClose: () => void;
  onSaved: () => void;
};

const isCompetitive = (t: EventType) => (COMPETITIVE_TYPES as readonly EventType[]).includes(t);

export default function EventModal({
  teams,
  event,
  defaultStart,
  defaultEnd,
  defaultType,
  defaultTeamId,
  defaultGameId,
  initialTab,
  onClose,
  onSaved,
}: Props) {
  const start = event ? new Date(event.start_at) : (defaultStart ?? new Date());
  const end = event ? new Date(event.end_at) : (defaultEnd ?? new Date(start.getTime() + 2 * 3600_000));

  const firstTeam =
    teams.find((t) => t.id === (event?.team_id ?? defaultTeamId) && (!defaultGameId || defaultGameId === "all" || gameOfTeam(t.game).id === defaultGameId)) ??
    teams.find((t) => defaultGameId && gameOfTeam(t.game).id === defaultGameId) ??
    teams[0];
  const [gameId, setGameId] = useState(event?.game ?? (defaultGameId && defaultGameId !== "all" ? defaultGameId : gameOfTeam(firstTeam?.game).id));
  const [teamId, setTeamId] = useState<number | undefined>(event?.team_id ?? firstTeam?.id);
  const [type, setType] = useState<EventType>(event?.type ?? defaultType ?? "SCRIM");
  const [title, setTitle] = useState(event?.title ?? "");
  const [date, setDate] = useState(toDateInput(start));
  const [startTime, setStartTime] = useState(toTimeInput(start));
  const [endTime, setEndTime] = useState(toTimeInput(end));
  const [opponent, setOpponent] = useState(event?.opponent ?? "");
  const [location, setLocation] = useState(event?.location ?? "");
  const [notes, setNotes] = useState(event?.notes ?? "");
  const [details, setDetails] = useState<EventDetails>(event?.details ?? {});
  const [result, setResult] = useState<ScrimResult | null>(event?.result ?? null);
  const [availability, setAvailability] = useState(event?.availability ?? []);
  const [strat, setStrat] = useState<Hub | null>(event?.strat ?? null);
  const [attendance, setAttendance] = useState<Attendance>(event?.attendance ?? {});
  /** joueurs convoqués ; null = les titulaires (réglage par défaut) */
  const [convened, setConvened] = useState<number[] | null>(event?.convened ?? null);
  const [tab, setTab] = useState<"infos" | "strat" | "suivi">(event ? (initialTab ?? "infos") : "infos");
  /** création rapide : l'essentiel d'abord, le reste (titre, lieu, options du jeu, convoqués, notes, strat) sur demande */
  const [more, setMore] = useState(!!event);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** nombre de semaines au total (1 = pas de répétition), seulement à la création */
  const [weeks, setWeeks] = useState(1);
  /** date de la copie, une semaine plus tard par défaut */
  const [dupDate, setDupDate] = useState(() => toDateInput(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7)));

  const game = getGame(gameId);
  const gameTeams = teams.filter((t) => gameOfTeam(t.game).id === gameId);
  const team = teams.find((t) => t.id === teamId);
  const fields = fieldsFor(game, type);
  const ended = event ? new Date(event.end_at) < new Date() : false;
  const roster = team ? rosterStatus(game, details, team.players, availability) : null;
  const counts = teamsPerGame(teams);

  function changeGame(id: string) {
    setGameId(id);
    // l'équipe doit jouer au jeu choisi
    const next = teams.find((t) => gameOfTeam(t.game).id === id);
    if (!team || gameOfTeam(team.game).id !== id) setTeamId(next?.id);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!teamId) return;
    setSaving(true);
    setError(null);
    const startAt = fromInputs(date, startTime);
    let endAt = fromInputs(date, endTime);
    if (endAt <= startAt) endAt = new Date(endAt.getTime() + 24 * 3600_000); // finit après minuit
    // mêmes heures locales les semaines suivantes, même après un changement d'heure
    const repeat = Array.from({ length: event ? 0 : weeks - 1 }, (_, i) => {
      const s = new Date(startAt);
      s.setDate(s.getDate() + 7 * (i + 1));
      const e = new Date(endAt);
      e.setDate(e.getDate() + 7 * (i + 1));
      return { start_at: s.toISOString(), end_at: e.toISOString() };
    });
    const payload = {
      team_id: teamId,
      type,
      title,
      start_at: startAt.toISOString(),
      end_at: endAt.toISOString(),
      opponent: isCompetitive(type) ? opponent : "",
      location,
      notes,
      details: sanitizeDetails(game, type, details),
      result: isCompetitive(type) ? result : null,
      strat,
      convened,
      ...(event ? { attendance } : { repeat }),
    };
    try {
      if (event) await api(`/api/events/${event.id}`, { method: "PATCH", json: payload });
      else await api("/api/events", { method: "POST", json: payload });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  /** Copie l'événement (infos, options du jeu, Strat Hub) à une autre date, sans dispos ni compte-rendu */
  async function duplicate() {
    if (!event || !teamId || !dupDate) return;
    setSaving(true);
    setError(null);
    const startAt = fromInputs(dupDate, startTime);
    let endAt = fromInputs(dupDate, endTime);
    if (endAt <= startAt) endAt = new Date(endAt.getTime() + 24 * 3600_000);
    try {
      await api("/api/events", {
        method: "POST",
        json: {
          team_id: teamId,
          type,
          title,
          start_at: startAt.toISOString(),
          end_at: endAt.toISOString(),
          opponent: isCompetitive(type) ? opponent : "",
          location,
          notes,
          details: sanitizeDetails(game, type, details),
          strat,
          convened,
        },
      });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  async function remove() {
    if (!event || !confirm("Supprimer cet événement ?")) return;
    await api(`/api/events/${event.id}`, { method: "DELETE" });
    onSaved();
  }

  async function setDispo(playerId: number, status: AvailabilityStatus) {
    if (!event) return;
    const res = await api<{ event: EventWithDetails }>(`/api/events/${event.id}/availability`, {
      method: "PUT",
      json: { playerId, status },
    });
    setAvailability(res.event.availability);
  }

  const players = team ? [...team.players].sort((a, b) => a.is_sub - b.is_sub) : [];
  const isConvened = (id: number) => (convened ? convened.includes(id) : !players.find((p) => p.id === id)?.is_sub);
  // convoqués sans réponse, d'après les dispos affichées (elles bougent quand on clique)
  const waiting = players.filter((p) => isConvened(p.id) && !availability.some((a) => a.player_id === p.id));

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4" onClick={onClose}>
      <form
        data-game={game.id}
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="animate-pop my-6 w-full max-w-2xl space-y-5 rounded-lg border border-line-strong bg-surface p-5 sm:p-6"
        style={{ borderTopColor: game.color, borderTopWidth: 3 }}
      >
        <div className="flex items-center gap-3">
          <h2 className="font-display text-lg font-semibold">{event ? "Modifier l'événement" : "Nouvel événement"}</h2>
          {event && <GameBadge game={game} />}
          {event && (
            <a href={`/matchs/${event.id}`} className="text-xs text-accent hover:underline">
              Page du match <ArrowUpRight className="inline h-3 w-3" aria-hidden />
            </a>
          )}
          <button type="button" onClick={onClose} className="ml-auto text-gray-400 hover:text-white" aria-label="Fermer">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        {more && (
        <div className="flex rounded-lg border border-line bg-background p-1" role="tablist">
          {(
            [
              ["infos", "Infos"],
              ["strat", "Strat Hub"],
              ...(event ? [["suivi", "Suivi"]] : []),
            ] as ["infos" | "strat" | "suivi", string][]
          ).map(([t, label]) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`flex-1 rounded-md px-3 py-1.5 text-sm transition ${tab === t ? "bg-raised font-semibold text-white" : "text-gray-400 hover:text-white"}`}
            >
              {label}
              {t === "strat" && strat && <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-accent align-middle" />}
            </button>
          ))}
        </div>
        )}

        {tab === "infos" && (
          <div className="animate-slide space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <span className="label">Jeu</span>
            <GameSelect value={gameId} onChange={changeGame} counts={counts} />
          </div>
          <div>
            <label className="label">Équipe</label>
            {gameTeams.length ? (
              <select className="input" value={teamId} onChange={(e) => setTeamId(Number(e.target.value))}>
                {gameTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            ) : (
              <p className="rounded-lg border border-dashed border-line px-3 py-2 text-sm text-gray-400">
                Aucune équipe sur {game.name}.{" "}
                <a href="/equipes" className="text-accent underline">
                  En créer une
                </a>
              </p>
            )}
          </div>
        </div>

        <div>
          <span className="label">Type</span>
          <div className="flex flex-wrap gap-1.5">
            {EVENT_TYPES.map((t) => {
              const info = EVENT_TYPE_INFO[t];
              return (
                <button
                  type="button"
                  key={t}
                  onClick={() => setType(t)}
                  aria-pressed={type === t}
                  className="rounded-md border px-3 py-1 text-sm transition"
                  style={{
                    borderColor: info.color + (type === t ? "" : "66"),
                    background: type === t ? info.color : "transparent",
                    color: type === t ? "var(--ink-mark)" : info.color,
                  }}
                >
                  <EventTypeIcon type={t} colored={false} /> {info.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {more && (
            <div className="col-span-2">
              <label className="label">Titre (optionnel)</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={EVENT_TYPE_INFO[type].label} />
            </div>
          )}
          <div className="col-span-2 sm:col-span-2">
            <label className="label">Jour</label>
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div>
            <label className="label">Début</label>
            <input type="time" className="input" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
          </div>
          <div>
            <label className="label">Fin</label>
            <input type="time" className="input" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
          </div>
          {isCompetitive(type) && (
            <div className="col-span-2">
              <label className="label">Adversaire</label>
              <input className="input" value={opponent} onChange={(e) => setOpponent(e.target.value)} placeholder="Nom de l'équipe adverse" />
            </div>
          )}
          {more && (
            <div className={isCompetitive(type) ? "col-span-2 sm:col-span-4" : "col-span-2"}>
              <label className="label">Lieu ou lien</label>
              <input className="input" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Discord vocal, salle, lien du lobby…" />
            </div>
          )}
          {!event && more && (
            <div className="col-span-2">
              <label className="label" htmlFor="repeat-weeks">
                Répéter
              </label>
              <select id="repeat-weeks" className="input" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
                <option value={1}>Une seule fois</option>
                {[2, 3, 4, 6, 8, 10, 12, 16].map((n) => (
                  <option key={n} value={n}>
                    Chaque semaine, {n} semaines
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {!more && (
          <button type="button" className="w-full rounded-md border border-dashed border-line py-2 text-sm text-gray-400 transition hover:border-line-strong hover:text-white" onClick={() => setMore(true)}>
            Plus d&apos;options : {[isCompetitive(type) && fields.length ? "maps et format" : fields.length ? "options du jeu" : null, "convoqués", "lieu", "notes", "répétition", "strat"].filter(Boolean).join(", ")}
          </button>
        )}

        {/* champs du jeu et du type : ils changent avec une petite transition */}
        {more && fields.length > 0 && (
          <section key={`${gameId}-${type}`} className="animate-slide space-y-2 rounded-lg border border-line p-3" style={{ background: `color-mix(in oklab, ${game.color} 4%, var(--surface))` }}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
              <GameBadge game={game} /> {EVENT_TYPE_INFO[type].label} · options
            </div>
            <GameFields fields={fields} value={details} onChange={setDetails} accent={game.color} />
          </section>
        )}

        {more && team && team.players.length > 0 && (
          <section>
            <div className="mb-1.5 flex items-center gap-2">
              <span className="label mb-0 flex-1">Convoqués</span>
              <button type="button" className="text-xs text-gray-400 hover:text-white" onClick={() => setConvened(null)}>
                Titulaires
              </button>
              <button type="button" className="text-xs text-gray-400 hover:text-white" onClick={() => setConvened(team.players.map((p) => p.id))}>
                Tout le monde
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {players.map((p) => {
                const on = isConvened(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      const base = convened ?? team.players.filter((x) => !x.is_sub).map((x) => x.id);
                      setConvened(on ? base.filter((id) => id !== p.id) : [...base, p.id]);
                    }}
                    className={`rounded-md border px-2.5 py-1 text-sm transition ${on ? "border-accent/60 bg-accent/10 text-white" : "border-line text-gray-500 hover:text-white"}`}
                  >
                    {p.name}
                    {p.is_sub === 1 && <span className="ml-1 text-[10px] text-violet">SUB</span>}
                  </button>
                );
              })}
            </div>
            <p className="mt-1 text-xs text-gray-500">
              {convened === null ? "Par défaut, les titulaires sont convoqués." : `${convened.length} joueur${convened.length > 1 ? "s" : ""} convoqué${convened.length > 1 ? "s" : ""}.`} Les convoqués qui n&apos;ont pas répondu sont relancés dans le rappel Discord.
            </p>
          </section>
        )}

        {more && (
          <div>
            <label className="label">{type === "VOD_REVIEW" || type === "MEETING" ? "Notes tactiques" : "Notes"}</label>
            <textarea className="input min-h-20" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Stratégie, objectifs, points à travailler…" />
          </div>
        )}
          </div>
        )}

        {tab === "strat" && (
          <div className="animate-slide">
            <StratHub game={game} value={strat} onChange={setStrat} eventId={event?.id} plannedMaps={Array.isArray(details.maps) ? details.maps : []} />
          </div>
        )}

        {tab === "suivi" && (
          <div className="animate-slide space-y-5">
        {event && team && (
          <section>
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="label mb-0">Disponibilités</span>
              {roster && <RosterMeter roster={roster} />}
            </div>
            {waiting.length > 0 && (
              <p className="mb-2 rounded-md bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                En attente de réponse : {waiting.map((p) => p.name).join(", ")}
              </p>
            )}
            {players.length === 0 && <p className="text-sm text-gray-500">Aucun joueur dans cette équipe.</p>}
            <ul className="space-y-1">
              {players.map((p) => {
                const current = availability.find((a) => a.player_id === p.id)?.status;
                return (
                  <li key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-raised px-3 py-1.5 text-sm">
                    <span className={`flex-1 ${isConvened(p.id) ? "" : "text-gray-500"}`}>
                      {p.name} {p.role && <span className="text-gray-500">· {p.role}</span>}
                      {p.is_sub === 1 && <span className="ml-1.5 rounded bg-violet/20 px-1 text-[10px] font-bold text-violet">SUB</span>}
                      {isConvened(p.id) && !current && <span className="ml-1.5 text-[11px] text-amber-300">en attente</span>}
                    </span>
                    <span className="flex gap-1">
                      {AVAILABILITY.map((s) => (
                        <button
                          type="button"
                          key={s}
                          title={AVAILABILITY_INFO[s].label}
                          aria-pressed={current === s}
                          onClick={() => setDispo(p.id, s)}
                          className={`rounded px-1.5 py-0.5 transition ${current === s ? "bg-line-strong" : "opacity-35 hover:opacity-100"}`}
                        >
                          <AvailabilityIcon status={s} />
                        </button>
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {event && team && ended && players.length > 0 && (
          <section>
            <span className="label">Présence réelle</span>
            <ul className="space-y-1">
              {players.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-raised px-3 py-1.5 text-sm">
                  <span className="flex-1">{p.name}</span>
                  {ATTENDANCE.map((a) => {
                    const on = attendance[String(p.id)] === a;
                    return (
                      <button
                        key={a}
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          const next = { ...attendance };
                          if (on) delete next[String(p.id)];
                          else next[String(p.id)] = a;
                          setAttendance(next);
                        }}
                        className="rounded-md border px-2 py-0.5 text-xs transition"
                        style={on ? { borderColor: ATTENDANCE_INFO[a].color, background: `color-mix(in oklab, ${ATTENDANCE_INFO[a].color} 15%, var(--surface))`, color: "white" } : { borderColor: "var(--line)", color: "#9ca3af" }}
                      >
                        <AttendanceDot mark={a} /> {ATTENDANCE_INFO[a].label}
                      </button>
                    );
                  })}
                </li>
              ))}
            </ul>
            <p className="mt-1 text-[11px] text-gray-500">Sert au taux de présence et de ponctualité dans Stats. Enregistré avec le bouton Enregistrer.</p>
          </section>
        )}

        {event && isCompetitive(type) && (ended || result) && (
          <section>
            <span className="label">Compte-rendu</span>
            <ScrimLog
              game={game}
              plannedMaps={Array.isArray(details.maps) ? details.maps : []}
              players={team?.players ?? []}
              eventId={event.id}
              value={result}
              onChange={setResult}
            />
          </section>
        )}

        {event && team && roster && (
          <section>
            <span className="label">Partager</span>
            <DiscordActions eventId={event.id} hasWebhook={!!team.discord_webhook} canSub={canCallSub(event, roster)} />
          </section>
        )}
          </div>
        )}

        {error && <p className="text-sm text-red-400">{error}</p>}

        {event && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label htmlFor="dup-date" className="text-gray-400">
              Dupliquer le
            </label>
            <input id="dup-date" type="date" className="input w-auto py-1" value={dupDate} onChange={(e) => setDupDate(e.target.value)} />
            <button type="button" className="btn-ghost py-1" onClick={duplicate} disabled={saving || !dupDate}>
              <Copy className="h-4 w-4" aria-hidden /> Dupliquer
            </button>
          </div>
        )}

        <div className="flex gap-2 border-t border-line pt-4">
          {event && (
            <button type="button" className="btn-danger" onClick={remove}>
              Supprimer
            </button>
          )}
          <button type="button" className="btn-ghost ml-auto" onClick={onClose}>
            Annuler
          </button>
          <button className="btn-primary" disabled={saving || !teamId}>
            {event ? "Enregistrer" : weeks > 1 ? `Créer ${weeks} événements` : "Créer"}
          </button>
        </div>
      </form>
    </div>
  );
}
