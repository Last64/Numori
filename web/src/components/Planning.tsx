"use client";

import { CalendarPlus, CalendarRange, ChevronLeft, ChevronRight, Gamepad2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import AvailabilityMatrix from "@/components/AvailabilityMatrix";
import EventCard from "@/components/EventCard";
import EventModal from "@/components/EventModal";
import GameSelect from "@/components/GameSelect";
import GameTheme from "@/components/GameTheme";
import Onboarding from "@/components/Onboarding";
import AgendaModal from "@/components/planning/AgendaModal";
import WeekTemplateModal from "@/components/planning/WeekTemplateModal";
import TimelineView from "@/components/TimelineView";
import { api } from "@/lib/api";
import { addDays, fmtDayLong, fmtDayShort, fmtMonth, sameDay, startOfDay, startOfMonth, startOfWeek } from "@/lib/dates";
import { gameOfTeam, getGame, teamsPerGame } from "@/lib/games";
import { EVENT_TYPE_INFO } from "@/lib/labels";
import { rosterStatus } from "@/lib/models";
import type { OnboardingProgress } from "@/lib/onboarding";
import type { EventWithDetails, TeamWithPlayers } from "@/lib/queries";

type View = "day" | "week" | "month" | "list" | "dispos";

const VIEWS: [View, string][] = [
  ["day", "Jour"],
  ["week", "Semaine"],
  ["month", "Mois"],
  ["list", "Liste"],
  ["dispos", "Dispos"],
];

/** « 16 – 22 nov. », ou « 30 nov. – 6 déc. » quand la semaine change de mois : tient sur une ligne avec la barre d'outils */
function fmtWeek(from: Date, to: Date) {
  const month = (d: Date) => d.toLocaleDateString("fr-FR", { month: "short" });
  return from.getMonth() === to.getMonth() ? `${from.getDate()} – ${to.getDate()} ${month(to)}` : `${from.getDate()} ${month(from)} – ${to.getDate()} ${month(to)}`;
}

export default function Planning({ onboarding }: { onboarding: OnboardingProgress | null }) {
  const [view, setView] = useState<View>("week");
  const [cursor, setCursor] = useState(() => new Date());
  const [gameId, setGameId] = useState("all");
  const [showPast, setShowPast] = useState(false);
  const [teams, setTeams] = useState<TeamWithPlayers[]>([]);
  const [hiddenTeams, setHiddenTeams] = useState<number[]>([]);
  const [events, setEvents] = useState<EventWithDetails[]>([]);
  const [modal, setModal] = useState<{ event?: EventWithDetails; start?: Date } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [panel, setPanel] = useState<"template" | "agenda" | null>(null);
  const params = useSearchParams();

  const range = useMemo(() => {
    if (view === "day") {
      const from = startOfDay(cursor);
      return { from, to: addDays(from, 1) };
    }
    if (view === "week" || view === "dispos") {
      const from = startOfWeek(cursor);
      return { from, to: addDays(from, 7) };
    }
    if (view === "list") {
      // les 30 prochains jours, et les 14 derniers pour remplir les comptes-rendus
      const today = startOfDay(new Date());
      return { from: addDays(today, showPast ? -14 : 0), to: addDays(today, 30) };
    }
    const from = startOfWeek(startOfMonth(cursor));
    return { from, to: addDays(from, 42) };
  }, [view, cursor, showPast]);

  const fetchData = useCallback(
    () =>
      Promise.all([
        api<TeamWithPlayers[]>("/api/teams"),
        api<EventWithDetails[]>(`/api/events?from=${range.from.toISOString()}&to=${range.to.toISOString()}`),
      ]),
    [range],
  );
  const apply = ([t, e]: [TeamWithPlayers[], EventWithDetails[]]) => {
    setTeams(t);
    setEvents(e);
    setLoaded(true);
  };
  const load = () => fetchData().then(apply);

  useEffect(() => {
    fetchData()
      .then(apply)
      .catch(() => {});
  }, [fetchData]);

  // ouvert depuis la recherche : /planning?event=12 affiche le jour de l'événement et l'ouvre
  useEffect(() => {
    const eventId = Number(params.get("event"));
    if (!eventId) return;
    api<EventWithDetails>(`/api/events/${eventId}`)
      .then((event) => {
        setCursor(new Date(event.start_at));
        setModal({ event });
      })
      .catch(() => {});
    // nettoie l'URL sans renavigation (une navigation remonterait le planning et fermerait la fenêtre)
    window.history.replaceState(null, "", "/planning");
  }, [params]);

  // le filtre de jeu restreint les équipes, puis les équipes masquées à la main
  const gameTeams = teams.filter((t) => gameId === "all" || gameOfTeam(t.game).id === gameId);
  const shownTeams = gameTeams.filter((t) => !hiddenTeams.includes(t.id));
  const visible = events.filter((e) => shownTeams.some((t) => t.id === e.team_id));
  const eventsOn = (day: Date) => visible.filter((e) => sameDay(new Date(e.start_at), day));
  const rosterOf = (e: EventWithDetails) => {
    const team = teams.find((t) => t.id === e.team_id);
    return team && team.players.length ? rosterStatus(getGame(e.game), e.details, team.players, e.availability) : undefined;
  };
  const calendarHref = `/api/calendar${shownTeams.length < teams.length ? `?teamIds=${shownTeams.map((t) => t.id).join(",")}` : ""}`;

  function move(dir: number) {
    const d = new Date(cursor);
    if (view === "day") d.setDate(d.getDate() + dir);
    if (view === "week" || view === "dispos") d.setDate(d.getDate() + 7 * dir);
    if (view === "month") d.setMonth(d.getMonth() + dir);
    setCursor(d);
  }

  function newEventOn(day: Date) {
    const start = new Date(day);
    start.setHours(18, 0, 0, 0);
    setModal({ start });
  }

  const title =
    view === "day"
      ? fmtDayLong(cursor)
      : view === "week" || view === "dispos"
        ? fmtWeek(range.from, addDays(range.to, -1))
        : view === "list"
          ? "Prochains événements"
          : fmtMonth(cursor);
  const today = new Date();
  const open = (event: EventWithDetails) => setModal({ event });

  return (
    <>
      <GameTheme game={gameId} />
      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-5 p-4 sm:p-6">
        <Onboarding initial={onboarding} />
        <div className="flex flex-wrap items-center gap-3">
          {view !== "list" ? (
            <div className="flex gap-1">
              <button className="btn-ghost" onClick={() => move(-1)} aria-label="Précédent">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button className="btn-ghost" onClick={() => setCursor(new Date())}>
                Aujourd&apos;hui
              </button>
              <button className="btn-ghost" onClick={() => move(1)} aria-label="Suivant">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-400">
              <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} className="accent-[var(--accent)]" />
              Inclure les 14 derniers jours
            </label>
          )}
          <h1 className="font-display text-xl sm:text-[22px]">{title}</h1>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="flex overflow-x-auto rounded-lg border border-line bg-surface p-1">
              {VIEWS.map(([v, label]) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`rounded-md px-3 py-1.5 text-sm transition ${view === v ? "bg-accent font-semibold text-ink" : "text-gray-400 hover:text-white"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {(view === "week" || view === "dispos") && (
              <button className="btn-ghost" onClick={() => setPanel("template")} disabled={!shownTeams.length} title="Semaine type : créneaux habituels, appliqués en un clic" aria-label="Semaine type">
                <CalendarRange className="h-4 w-4" aria-hidden /> <span className="hidden 2xl:inline">Semaine type</span>
              </button>
            )}
            <button className="btn-ghost" onClick={() => setPanel("agenda")} title="Agenda : Google Agenda, téléphone, fichier .ics" aria-label="Agenda">
              <CalendarPlus className="h-4 w-4" aria-hidden /> <span className="hidden 2xl:inline">Agenda</span>
            </button>
            <button className="btn-primary" onClick={() => setModal({ start: undefined })} disabled={!teams.length}>
              + Événement
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <div className="w-full sm:w-56">
            <GameSelect value={gameId} onChange={setGameId} allLabel="Tous les jeux" counts={teamsPerGame(teams)} />
          </div>
          {gameTeams.map((t) => {
            const hidden = hiddenTeams.includes(t.id);
            return (
              <button
                key={t.id}
                onClick={() => setHiddenTeams(hidden ? hiddenTeams.filter((id) => id !== t.id) : [...hiddenTeams, t.id])}
                className={`flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-1 transition hover:border-line-strong ${hidden ? "opacity-40" : ""}`}
                title={hidden ? "Afficher cette équipe" : "Masquer cette équipe"}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} />
                {t.name}
                {t.game && <span className="text-gray-500">· {t.game}</span>}
              </button>
            );
          })}
          {loaded && teams.length > 0 && gameTeams.length === 0 && (
            <span className="text-gray-500">
              Aucune équipe sur {getGame(gameId).name}.{" "}
              <a href="/equipes" className="text-accent underline">
                En créer une
              </a>
            </span>
          )}
          <span className="ml-auto hidden flex-wrap gap-3 text-xs text-gray-400 xl:flex">
            {Object.values(EVENT_TYPE_INFO).map((i) => (
              <span key={i.label} className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm" style={{ background: i.color }} />
                {i.label}
              </span>
            ))}
          </span>
        </div>

        {loaded && teams.length === 0 && (
          <div className="card flex flex-col items-center gap-3 border-dashed p-10 text-center">
            <Gamepad2 className="h-8 w-8 text-accent" aria-hidden />
            <h2 className="font-display text-lg font-semibold">Aucune équipe pour l&apos;instant</h2>
            <p className="max-w-md text-sm text-gray-400">Crée ta première équipe et ajoute ses joueurs, puis reviens ici pour remplir son planning.</p>
            <a href="/equipes" className="btn-primary mt-2">
              Créer une équipe
            </a>
          </div>
        )}

        {view === "list" && <TimelineView events={visible} teams={teams} onOpen={open} />}

        {view === "dispos" && <AvailabilityMatrix key={gameId} teams={shownTeams} events={visible} onChanged={load} onOpen={open} />}

        {view === "day" && (
          <div className="card p-4" onDoubleClick={() => newEventOn(cursor)}>
            <div className="space-y-2">
              {eventsOn(cursor).map((e) => (
                <EventCard key={e.id} event={e} roster={rosterOf(e)} onClick={() => open(e)} />
              ))}
              {eventsOn(cursor).length === 0 && <p className="py-10 text-center text-gray-500">Rien de prévu ce jour-là.</p>}
            </div>
            <button className="btn-ghost mt-4" onClick={() => newEventOn(cursor)}>
              + Ajouter ce jour
            </button>
          </div>
        )}

        {view === "week" && (
          <div className="grid flex-1 grid-cols-1 gap-2 md:grid-cols-7">
            {Array.from({ length: 7 }, (_, i) => addDays(range.from, i)).map((day) => {
              const isToday = sameDay(day, today);
              return (
                <div
                  key={day.toISOString()}
                  onClick={() => newEventOn(day)}
                  className={`group flex min-h-44 cursor-pointer flex-col gap-2 rounded-lg border p-2 transition ${
                    isToday ? "border-mark/50 bg-mark/[0.05]" : "border-line bg-surface/60 hover:border-line-strong"
                  }`}
                >
                  <div className="flex items-center justify-between px-1">
                    <span className={`text-[11px] font-semibold uppercase tracking-[0.06em] ${isToday ? "text-mark" : "text-gray-400"}`}>{fmtDayShort(day)}</span>
                    <span className="text-xs text-gray-500 opacity-0 group-hover:opacity-100">+ ajouter</span>
                  </div>
                  {eventsOn(day).map((e) => (
                    <EventCard key={e.id} event={e} roster={rosterOf(e)} onClick={() => open(e)} />
                  ))}
                </div>
              );
            })}
          </div>
        )}

        {view === "month" && (
          <div className="grid grid-cols-7 gap-1">
            {["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."].map((d) => (
              <div key={d} className="px-2 text-xs font-medium uppercase text-gray-500">
                {d}
              </div>
            ))}
            {Array.from({ length: 42 }, (_, i) => addDays(range.from, i)).map((day) => {
              const inMonth = day.getMonth() === cursor.getMonth();
              const isToday = sameDay(day, today);
              const dayEvents = eventsOn(day);
              return (
                <div
                  key={day.toISOString()}
                  onClick={() => {
                    setCursor(day);
                    setView("day");
                  }}
                  className={`min-h-24 cursor-pointer space-y-1 overflow-hidden rounded-lg border p-1.5 transition ${
                    isToday ? "border-mark/50 bg-mark/[0.05]" : "border-line bg-surface/60 hover:border-line-strong"
                  } ${inMonth ? "" : "opacity-40"}`}
                >
                  <div className={`text-xs ${isToday ? "font-bold text-mark" : "text-gray-400"}`}>{day.getDate()}</div>
                  {dayEvents.slice(0, 3).map((e) => (
                    <EventCard key={e.id} event={e} roster={rosterOf(e)} compact onClick={() => open(e)} />
                  ))}
                  {dayEvents.length > 3 && <div className="text-xs text-gray-500">+{dayEvents.length - 3} autres</div>}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {modal && teams.length > 0 && (
        <EventModal
          key={modal.event?.id ?? "new"}
          teams={teams}
          event={modal.event}
          defaultStart={modal.start}
          defaultTeamId={shownTeams[0]?.id}
          defaultGameId={gameId}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            load();
          }}
        />
      )}
      {panel === "template" && (
        <WeekTemplateModal monday={range.from} teams={shownTeams} events={visible} onClose={() => setPanel(null)} onApplied={() => load()} />
      )}
      {panel === "agenda" && <AgendaModal downloadHref={calendarHref} onClose={() => setPanel(null)} />}
    </>
  );
}
