"use client";

import BrandLoader from "@/components/BrandLoader";
import { Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GameBadge } from "@/components/GameSelect";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import { GAMES, gameOfTeam, getGame } from "@/lib/games";
import type { TeamWithPlayers } from "@/lib/queries";
import { BEST_OF, FORMAT_INFO, MAX_PARTICIPANTS, type Tournament, type TournamentFormat, type TournamentSummary } from "@/lib/tournamentModel";

const PLAYABLE = GAMES.filter((g) => g.id !== "global");
/** équipes qualifiées d'office faute d'adversaire au premier tour */
const byes = (n: number) => 2 ** Math.ceil(Math.log2(n)) - n;

/** Liste des tournois et création */
export default function TournamentsPage({ initial, initialTeams }: { initial: TournamentSummary[] | null; initialTeams: TeamWithPlayers[] | null }) {
  const [list, setList] = useState<TournamentSummary[] | null>(initial);
  const [teams, setTeams] = useState<TeamWithPlayers[]>(initialTeams ?? []);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initial) return;
    api<TournamentSummary[]>("/api/tournaments")
      .then(setList)
      .catch((err) => setError((err as Error).message));
    api<TeamWithPlayers[]>("/api/teams")
      .then(setTeams)
      .catch(() => {});
  }, [initial]);

  return (
    <>
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-semibold">Tournois</h1>
          <p className="text-sm text-gray-400">Organise un tournoi interne ou suis un tournoi externe : élimination directe ou double, championnat, poules puis phase finale. Les scores font avancer le tableau, et les matchs de ton équipe vont au planning.</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <section>
            <h2 className="mb-3 font-semibold">Tes tournois</h2>
            {error && <p className="text-sm text-red-400">{error}</p>}
            {!list && !error && <p className="text-sm text-gray-500">Chargement…</p>}
            {list?.length === 0 && (
              <p className="rounded-lg border border-dashed border-line p-6 text-center text-sm text-gray-500">
                <Trophy className="mx-auto mb-2 h-6 w-6 text-gray-600" aria-hidden />
                Aucun tournoi pour l&apos;instant. Crée le premier avec le formulaire.
              </p>
            )}
            <ul className="space-y-2">
              {list?.map((t) => (
                <li key={t.id}>
                  <Link href={`/tournois/${t.id}`} className="card flex flex-wrap items-center gap-x-4 gap-y-1 p-4 transition hover:border-line-strong">
                    <GameBadge game={getGame(t.game)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{t.name}</span>
                      <span className="block text-xs text-gray-500">
                        {FORMAT_INFO[t.format].label} · BO{t.best_of} · {t.participant_count} équipes
                        {t.starts_on ? ` · ${new Date(`${t.starts_on}T12:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : ""}
                      </span>
                    </span>
                    <span className="text-right text-xs">
                      {t.champion ? (
                        <span className="flex items-center gap-1 font-medium text-accent">
                          <Trophy className="h-3.5 w-3.5" aria-hidden /> {t.champion}
                        </span>
                      ) : (
                        <span className="text-gray-400">
                          {t.played}/{t.total} matchs joués
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <NewTournament teams={teams} />
        </div>
      </main>
    </>
  );
}

function NewTournament({ teams }: { teams: TeamWithPlayers[] }) {
  const toast = useToast();
  const router = useRouter();
  const [name, setName] = useState("");
  const [game, setGame] = useState<string>(PLAYABLE[0].id);
  const [format, setFormat] = useState<TournamentFormat>("single");
  const [bestOf, setBestOf] = useState(1);
  const [teamId, setTeamId] = useState<number | "">("");
  const [others, setOthers] = useState("");
  const [seeding, setSeeding] = useState<"list" | "random">("list");
  const [startsOn, setStartsOn] = useState("");
  const [groups, setGroups] = useState(2);
  const [qualified, setQualified] = useState(2);
  const [saving, setSaving] = useState(false);

  const gameTeams = teams.filter((t) => gameOfTeam(t.game).id === game);
  const names = others.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const count = names.length + (teamId ? 1 : 0);
  const bracket = format === "single" || format === "double";
  const perGroup = Math.floor(count / groups);
  const groupsOk = format !== "groups" || (count >= groups * 2 && qualified <= perGroup);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const t = await api<Tournament>("/api/tournaments", {
        method: "POST",
        json: { name, game, format, best_of: bestOf, team_id: teamId || null, participants: names, seeding, starts_on: startsOn || null, groups, qualified },
      });
      toast(`${t.name} créé`);
      router.push(`/tournois/${t.id}`);
    } catch (err) {
      toast((err as Error).message, "error");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="card h-fit space-y-4 p-5">
      <h2 className="font-semibold">Nouveau tournoi</h2>
      {saving && <BrandLoader overlay label="Création du tournoi" />}
      <div>
        <label className="label" htmlFor="tn-name">
          Nom
        </label>
        <input id="tn-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Coupe d'hiver" maxLength={80} required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="tn-game">
            Jeu
          </label>
          <select
            id="tn-game"
            className="input"
            value={game}
            onChange={(e) => {
              setGame(e.target.value);
              setTeamId("");
            }}
          >
            {PLAYABLE.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="tn-date">
            Date
          </label>
          <input id="tn-date" type="date" className="input" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
        </div>
      </div>
      <fieldset>
        <legend className="label">Format</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          {(Object.keys(FORMAT_INFO) as TournamentFormat[]).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={format === f}
              onClick={() => setFormat(f)}
              className={`rounded-lg border p-3 text-left text-sm transition ${format === f ? "border-accent/70 bg-accent/[0.06]" : "border-line hover:border-line-strong"}`}
            >
              <span className="block font-semibold">{FORMAT_INFO[f].label}</span>
              <span className="block text-xs text-gray-400">{FORMAT_INFO[f].hint}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="tn-bo">
            Matchs
          </label>
          <select id="tn-bo" className="input" value={bestOf} onChange={(e) => setBestOf(Number(e.target.value))}>
            {BEST_OF.map((b) => (
              <option key={b} value={b}>
                BO{b}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="tn-team">
            Ton équipe
          </label>
          <select id="tn-team" className="input" value={teamId} onChange={(e) => setTeamId(e.target.value ? Number(e.target.value) : "")}>
            <option value="">Aucune</option>
            {gameTeams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="tn-others">
          {teamId ? "Autres équipes" : "Équipes"}, une par ligne
        </label>
        <textarea id="tn-others" className="input min-h-32 text-sm" value={others} onChange={(e) => setOthers(e.target.value)} placeholder={"Horizon\nZenith\nAurora"} />
        <div className="mt-1 flex items-center justify-between text-xs text-gray-500">
          <span>
            {count} équipe{count > 1 ? "s" : ""}
            {bracket && count > 2 && (count & (count - 1)) !== 0 ? `, ${byes(count)} exemptée${byes(count) > 1 ? "s" : ""} du premier tour` : ""}
          </span>
          <span>max {MAX_PARTICIPANTS}</span>
        </div>
      </div>
      {format === "groups" && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="tn-groups">
              Poules
            </label>
            <select id="tn-groups" className="input" value={groups} onChange={(e) => setGroups(Number(e.target.value))}>
              {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  {n} poules
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="tn-qualified">
              Qualifiés par poule
            </label>
            <select id="tn-qualified" className="input" value={qualified} onChange={(e) => setQualified(Number(e.target.value))}>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? "Le premier" : `Les ${n} premiers`}
                </option>
              ))}
            </select>
          </div>
          <p className={`col-span-2 text-xs ${groupsOk ? "text-gray-500" : "text-amber-300"}`}>
            {count < groups * 2
              ? `Il faut au moins ${groups * 2} équipes pour ${groups} poules.`
              : qualified > perGroup
                ? `Une poule n'a que ${perGroup} équipes : ${perGroup} qualifiés au plus.`
                : `Poules de ${perGroup}${count % groups ? ` ou ${perGroup + 1}` : ""} équipes, réparties en serpentin selon l'ordre de la liste. ${groups * qualified} équipes en phase finale.`}
          </p>
        </div>
      )}
      {format !== "league" && (
        <fieldset>
          <legend className="label">Têtes de série</legend>
          <div className="flex gap-4 text-sm">
            {(
              [
                ["list", "Dans l'ordre de la liste"],
                ["random", "Tirage au sort"],
              ] as const
            ).map(([v, l]) => (
              <label key={v} className="flex items-center gap-2 text-gray-300">
                <input type="radio" name="seeding" checked={seeding === v} onChange={() => setSeeding(v)} className="accent-[#5b6ee1]" /> {l}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <button className="btn-primary w-full" disabled={saving || !name.trim() || count < 2 || !groupsOk}>
        {saving ? "Création…" : "Créer le tournoi"}
      </button>
    </form>
  );
}
