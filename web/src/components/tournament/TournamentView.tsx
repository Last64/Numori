"use client";

import { CalendarPlus, ClipboardCopy, Share2, Trash2, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GameBadge } from "@/components/GameSelect";
import GameTheme from "@/components/GameTheme";
import Logo from "@/components/Logo";
import Nav from "@/components/Nav";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import { getGame } from "@/lib/games";
import { FORMAT_INFO, GROUP_NAMES, groupStandings, matchLabel, progress, roundLabel, standings, winnerOf, type Src, type Standing, type TMatch, type Tournament } from "@/lib/tournamentModel";

/** Hauteur d'un match dans le tableau (px) : sert à aligner les tours entre eux */
const CARD = 76;
const GAP = 16;

/** Rafraîchissement de la page publique (les scores saisis par le manager apparaissent sans recharger) */
const PUBLIC_REFRESH_MS = 30_000;

/**
 * Tableau ou classement d'un tournoi.
 * Avec `token`, version publique en lecture seule (lien partagé aux équipes adverses), sans menu ni actions.
 */
export default function TournamentView({ id, token }: { id?: number; token?: string }) {
  const toast = useToast();
  const router = useRouter();
  const [t, setT] = useState<Tournament | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<string | null>(null);
  const readOnly = !!token;
  const Frame = readOnly ? PublicShell : Shell;

  useEffect(() => {
    if (token) {
      const load = () =>
        fetch(`/api/public/tournaments/${encodeURIComponent(token)}`)
          .then(async (r) => {
            if (!r.ok) return setError(r.status === 404 ? "Ce lien n'est plus actif." : `Erreur ${r.status}`);
            setT(await r.json());
            setLoadedAt(new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }));
          })
          .then(() => {}, () => setError("Le site ne répond pas."));
      load();
      const timer = setInterval(load, PUBLIC_REFRESH_MS);
      return () => clearInterval(timer);
    }
    api<Tournament>(`/api/tournaments/${id}`)
      .then(setT)
      .catch((err) => setError((err as Error).message));
  }, [id, token]);

  async function patch(json: Record<string, unknown>, done?: string) {
    try {
      setT(await api<Tournament>(`/api/tournaments/${id}`, { method: "PATCH", json }));
      if (done) toast(done);
      return true;
    } catch (err) {
      toast((err as Error).message, "error");
      return false;
    }
  }

  async function remove() {
    if (!t || !confirm(`Supprimer « ${t.name} » ? Les événements déjà mis au planning restent.`)) return;
    await api(`/api/tournaments/${id}`, { method: "DELETE" });
    router.push("/tournois");
  }

  if (error)
    return (
      <Frame>
        <p className="text-sm text-red-400">{error}</p>
      </Frame>
    );
  if (!t)
    return (
      <Frame>
        <p className="text-sm text-gray-500">Chargement…</p>
      </Frame>
    );

  const game = getGame(t.game);
  const { played, total, champion } = progress(t);
  const name = (pid: string | null) => t.participants.find((p) => p.id === pid);
  const rounds = Math.max(...t.matches.map((m) => m.round)) + 1;
  const ours = t.participants.find((p) => p.ours);
  // qualifiés par poule : le rang le plus bas demandé par la phase finale
  const qualifiedPerGroup = Math.max(0, ...t.matches.flatMap((m) => [m.srcA, m.srcB]).map((x) => (x && "group" in x ? x.rank + 1 : 0)));

  const matchCard = (m: TMatch) => <MatchCard key={m.id} t={t} m={m} nameOf={name} editable={!readOnly} canSchedule={!readOnly && !!t.team_id && !!ours && (m.a === ours.id || m.b === ours.id)} onScore={(sa, sb) => patch({ score: { matchId: m.id, sa, sb } })} onSchedule={(start_at) => patch({ schedule: { matchId: m.id, start_at }, }, "Match ajouté au planning")} />;

  return (
    <Frame game={game.id}>
      <header className="flex flex-wrap items-center gap-3">
        <div className="flex-1">
          {!readOnly && (
            <Link href="/tournois" className="text-sm text-gray-400 hover:text-white">
              Tournois
            </Link>
          )}
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold">
            <GameBadge game={game} /> {t.name}
          </h1>
          <p className="text-sm text-gray-400">
            {FORMAT_INFO[t.format].label} · BO{t.best_of} · {t.participants.length} équipes · {played}/{total} matchs joués
            {t.starts_on ? ` · ${new Date(`${t.starts_on}T12:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}` : ""}
          </p>
        </div>
        {champion && (
          <span className="flex items-center gap-2 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-sm font-semibold text-accent">
            <Trophy className="h-4 w-4" aria-hidden /> {champion}
          </span>
        )}
        {!readOnly && (
          <button className="btn-ghost py-1.5 text-red-300" onClick={remove}>
            <Trash2 className="h-4 w-4" aria-hidden /> Supprimer
          </button>
        )}
      </header>
      {!readOnly && <SharePanel t={t} patch={patch} />}
      {readOnly && loadedAt && <p className="text-xs text-gray-500">Mis à jour automatiquement, dernière lecture à {loadedAt}.</p>}

      {t.format === "single" && <BracketColumns t={t} matches={t.matches} card={matchCard} />}

      {t.format === "double" && (
        <div className="space-y-8">
          <section>
            <h2 className="mb-3 font-semibold">Tableau principal</h2>
            <BracketColumns t={t} matches={t.matches.filter((m) => m.bracket === "W")} card={matchCard} />
          </section>
          {t.matches.some((m) => m.bracket === "L") && (
            <section>
              <h2 className="mb-1 font-semibold">Tableau des perdants</h2>
              <p className="mb-3 text-xs text-gray-500">Une défaite dans le tableau principal envoie ici ; une seconde défaite élimine.</p>
              <BracketColumns t={t} matches={t.matches.filter((m) => m.bracket === "L")} card={matchCard} />
            </section>
          )}
          <section className="max-w-xs">
            <h2 className="mb-3 font-semibold">Grande finale</h2>
            {t.matches.filter((m) => m.bracket === "F").map(matchCard)}
          </section>
        </div>
      )}

      {t.format === "league" && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <section>
            <h2 className="mb-3 font-semibold">Classement</h2>
            <StandingsTable rows={standings(t)} />
            <p className="mt-2 text-xs text-gray-500">3 points la victoire, 1 le nul. Départage à la différence, puis au score marqué.</p>
          </section>
          <section className="space-y-4">
            {Array.from({ length: rounds }, (_, r) => (
              <div key={r}>
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">{roundLabel("league", r, rounds)}</h2>
                <div className="grid gap-2 sm:grid-cols-2">{t.matches.filter((m) => m.round === r).map(matchCard)}</div>
              </div>
            ))}
          </section>
        </div>
      )}

      {t.format === "groups" && (
        <div className="space-y-8">
          <div className="grid gap-6 lg:grid-cols-2">
            {[...new Set(t.participants.map((p) => p.group ?? 0))]
              .sort((a, b) => a - b)
              .map((g) => (
                <GroupCard key={g} t={t} group={g} qualified={qualifiedPerGroup} card={matchCard} />
              ))}
          </div>
          <section>
            <h2 className="mb-1 font-semibold">Phase finale</h2>
            <p className="mb-3 text-xs text-gray-500">
              {qualifiedPerGroup > 1 ? `Les ${qualifiedPerGroup} premiers` : "Le premier"} de chaque poule, en tableau croisé. Les affiches se remplissent quand une poule est terminée.
            </p>
            <BracketColumns t={t} matches={t.matches.filter((m) => m.bracket === "P")} card={matchCard} />
          </section>
        </div>
      )}
    </Frame>
  );
}

/** Un tableau à élimination : une colonne par tour, les matchs centrés sur ceux du tour précédent */
function BracketColumns({ t, matches, card }: { t: Tournament; matches: TMatch[]; card: (m: TMatch) => React.ReactNode }) {
  const rounds = [...new Set(matches.map((m) => m.round))].sort((a, b) => a - b);
  const tallest = Math.max(1, ...rounds.map((r) => matches.filter((m) => m.round === r).length));
  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex min-w-max gap-6">
        {rounds.map((r) => {
          const ms = matches.filter((m) => m.round === r).sort((a, b) => a.index - b.index);
          return (
            <div key={r} className="w-64">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500">{matchLabel(t, ms[0])}</h3>
              <div className="flex flex-col justify-around" style={{ height: tallest * (CARD + GAP) }}>
                {ms.map(card)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StandingsTable({ rows, qualified = 0 }: { rows: Standing[]; qualified?: number }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full text-sm">
        <thead className="bg-raised text-[11px] uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-3 py-2 text-left">#</th>
            <th className="px-3 py-2 text-left">Équipe</th>
            <th className="px-2 py-2 text-right">J</th>
            <th className="px-2 py-2 text-right">V</th>
            <th className="px-2 py-2 text-right">N</th>
            <th className="px-2 py-2 text-right">D</th>
            <th className="px-2 py-2 text-right">Diff</th>
            <th className="px-3 py-2 text-right">Pts</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line tabular-nums">
          {rows.map((s, i) => (
            <tr key={s.id} className={s.ours ? "bg-accent/[0.05]" : ""}>
              <td className={`px-3 py-2 ${i < qualified ? "font-semibold text-[#4f9e72]" : "text-gray-500"}`}>{i + 1}</td>
              <td className={`px-3 py-2 font-medium ${s.ours ? "text-accent" : ""}`}>{s.name}</td>
              <td className="px-2 py-2 text-right">{s.played}</td>
              <td className="px-2 py-2 text-right">{s.won}</td>
              <td className="px-2 py-2 text-right">{s.drawn}</td>
              <td className="px-2 py-2 text-right">{s.lost}</td>
              <td className="px-2 py-2 text-right">{s.scored - s.conceded > 0 ? `+${s.scored - s.conceded}` : s.scored - s.conceded}</td>
              <td className="px-3 py-2 text-right font-semibold">{s.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Une poule : son classement (qualifiés en vert) et ses matchs par journée */
function GroupCard({ t, group, qualified, card }: { t: Tournament; group: number; qualified: number; card: (m: TMatch) => React.ReactNode }) {
  const matches = t.matches.filter((m) => m.bracket === "G" && m.group === group);
  const days = [...new Set(matches.map((m) => m.round))].sort((a, b) => a - b);
  const left = matches.filter((m) => m.sa === null || m.sb === null).length;
  return (
    <section className="card space-y-3 p-4">
      <div className="flex items-baseline gap-2">
        <h2 className="flex-1 font-semibold">Poule {GROUP_NAMES[group]}</h2>
        <span className="text-xs text-gray-500">{left ? `${left} match${left > 1 ? "s" : ""} à jouer` : "Terminée"}</span>
      </div>
      <StandingsTable rows={groupStandings(t, group)} qualified={left ? 0 : qualified} />
      <details>
        <summary className="cursor-pointer text-sm text-gray-400 hover:text-white">Matchs de la poule</summary>
        <div className="mt-3 space-y-3">
          {days.map((d) => (
            <div key={d}>
              <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-gray-500">Journée {d + 1}</h3>
              <div className="grid gap-2 sm:grid-cols-2">{matches.filter((m) => m.round === d).map(card)}</div>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}

/** Page publique : pas de menu de l'espace manager */
function PublicShell({ game, children }: { game?: string; children: React.ReactNode }) {
  return (
    <>
      <GameTheme game={game} />
      <header className="border-b border-line px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Logo href="/" />
          <span className="text-xs text-gray-500">Lecture seule</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6">{children}</main>
    </>
  );
}

/** Lien public du tournoi : à créer, copier ou couper */
function SharePanel({ t, patch }: { t: Tournament; patch: (json: Record<string, unknown>, done?: string) => Promise<boolean> }) {
  const toast = useToast();
  // affiché seulement après le chargement du tournoi, donc toujours dans le navigateur
  const url = t.share_token ? `${window.location.origin}/t/${t.share_token}` : "";
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface px-4 py-3 text-sm">
      <Share2 className="h-4 w-4 text-gray-400" aria-hidden />
      {t.share_token ? (
        <>
          <span className="text-gray-300">Lien public, en lecture seule :</span>
          <input className="input min-w-56 flex-1 py-1 font-mono text-xs" readOnly value={url} aria-label="Lien public du tournoi" onFocus={(e) => e.target.select()} />
          <button
            className="btn-ghost py-1"
            onClick={() => navigator.clipboard.writeText(url).then(() => toast("Lien copié"), () => toast("Copie impossible", "error"))}
          >
            <ClipboardCopy className="h-4 w-4" aria-hidden /> Copier
          </button>
          <button className="text-xs text-gray-500 hover:text-red-300" onClick={() => patch({ share: false }, "Lien désactivé")}>
            Désactiver
          </button>
        </>
      ) : (
        <>
          <span className="flex-1 text-gray-400">Partage le tableau aux autres équipes : elles le suivent en direct, sans pouvoir le modifier.</span>
          <button className="btn-ghost py-1" onClick={() => patch({ share: true }, "Lien public créé")}>
            Créer un lien public
          </button>
        </>
      )}
    </div>
  );
}

function Shell({ game, children }: { game?: string; children: React.ReactNode }) {
  return (
    <>
      <Nav />
      <GameTheme game={game} />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6">{children}</main>
    </>
  );
}

/** Un match : les deux équipes, leurs scores à saisir, et pour notre équipe l'ajout au planning */
function MatchCard({
  t,
  m,
  nameOf,
  editable,
  canSchedule,
  onScore,
  onSchedule,
}: {
  t: Tournament;
  m: TMatch;
  nameOf: (id: string | null) => { name: string; ours: boolean } | undefined;
  editable: boolean;
  canSchedule: boolean;
  onScore: (sa: number | null, sb: number | null) => Promise<boolean>;
  onSchedule: (startAt: string) => Promise<boolean>;
}) {
  const [sa, setSa] = useState(m.sa === null ? "" : String(m.sa));
  const [sb, setSb] = useState(m.sb === null ? "" : String(m.sb));
  const [planning, setPlanning] = useState(false);
  const [when, setWhen] = useState("");
  const winner = winnerOf(m);
  const ready = !!m.a && !!m.b && !m.bye;

  // le tableau a bougé (résultat d'un tour précédent) : on reprend les scores du serveur
  const [seen, setSeen] = useState(`${m.a}|${m.b}|${m.sa}|${m.sb}`);
  const key = `${m.a}|${m.b}|${m.sa}|${m.sb}`;
  if (key !== seen) {
    setSeen(key);
    setSa(m.sa === null ? "" : String(m.sa));
    setSb(m.sb === null ? "" : String(m.sb));
  }

  async function commit() {
    const a = sa === "" ? null : Number(sa);
    const b = sb === "" ? null : Number(sb);
    if (a === m.sa && b === m.sb) return;
    if ((a === null) !== (b === null)) return; // on attend le second score
    if (!(await onScore(a, b))) {
      setSa(m.sa === null ? "" : String(m.sa));
      setSb(m.sb === null ? "" : String(m.sb));
    }
  }

  const row = (pid: string | null, src: Src | null | undefined, value: string, set: (v: string) => void, label: string) => {
    const p = nameOf(pid);
    const lost = winner && pid && winner !== pid;
    return (
      <div className="flex items-center gap-2 px-3 py-1.5">
        <span className={`min-w-0 flex-1 truncate text-sm ${!p ? "italic text-gray-600" : lost ? "text-gray-500" : "font-medium"} ${p?.ours ? "text-accent" : ""}`}>
          {p?.name ?? (m.bye ? "Exempté" : placeholder(src))}
        </span>
        {ready && !editable && <span className="w-8 text-center text-sm font-semibold tabular-nums">{value === "" ? "-" : value}</span>}
        {ready && editable && (
          <input
            className="w-10 rounded border border-line bg-raised px-1 py-0.5 text-center text-sm tabular-nums outline-none focus:border-accent/70"
            inputMode="numeric"
            value={value}
            aria-label={`Score ${label}`}
            onChange={(e) => set(e.target.value.replace(/\D/g, "").slice(0, 2))}
            onBlur={commit}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          />
        )}
      </div>
    );
  };

  return (
    <div className={`rounded-lg border bg-surface ${winner && nameOf(winner)?.ours ? "border-accent/40" : "border-line"}`} style={t.format !== "league" && m.bracket !== "G" ? { minHeight: CARD } : undefined}>
      <div className="divide-y divide-line">
        {row(m.a, m.srcA, sa, setSa, nameOf(m.a)?.name ?? "équipe 1")}
        {row(m.b, m.srcB, sb, setSb, nameOf(m.b)?.name ?? "équipe 2")}
      </div>
      {canSchedule && ready && (
        <div className="border-t border-line px-3 py-1.5 text-xs">
          {planning ? (
            <form
              className="flex items-center gap-1.5"
              onSubmit={async (e) => {
                e.preventDefault();
                if (when && (await onSchedule(new Date(when).toISOString()))) setPlanning(false);
              }}
            >
              <input type="datetime-local" className="input px-1.5 py-0.5 text-xs" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="Date du match" autoFocus />
              <button className="btn-primary px-2 py-0.5 text-xs" disabled={!when}>
                OK
              </button>
            </form>
          ) : m.event_id ? (
            <span className="flex items-center gap-2 text-gray-400">
              <Link href={`/matchs/${m.event_id}`} className="text-accent hover:underline">
                {m.at ? new Date(m.at).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Au planning"}
              </Link>
              <button className="hover:text-white" onClick={() => setPlanning(true)}>
                Changer
              </button>
            </span>
          ) : (
            <button className="flex items-center gap-1 text-gray-400 hover:text-white" onClick={() => setPlanning(true)}>
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden /> Mettre au planning
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Texte d'une place encore vide : « 1er poule A », sinon « À déterminer » */
function placeholder(src: Src | null | undefined) {
  if (src && "group" in src) return `${src.rank + 1}${src.rank ? "e" : "er"} poule ${GROUP_NAMES[src.group]}`;
  return "À déterminer";
}
