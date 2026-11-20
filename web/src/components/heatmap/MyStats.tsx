import type { PlayerStats } from "@/lib/playerPage";

const OUTCOME = { W: { letter: "V", color: "#4fb07a" }, L: { letter: "D", color: "#e05a62" }, D: { letter: "N", color: "#94a3b8" } } as const;

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-md border border-line bg-sunken px-3 py-2.5">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</div>
      <div className="mt-0.5 font-mono text-lg tabular-nums">{value}</div>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}

/** Mes stats : réponses, présence, performances et derniers résultats de l'équipe (90 jours) */
export default function MyStats({ stats }: { stats: PlayerStats | null }) {
  if (!stats || (!stats.events && !stats.team.matches)) {
    return (
      <section className="card space-y-1 p-4 sm:p-5">
        <h2 className="font-display text-[15px]">Mes stats</h2>
        <p className="text-sm text-gray-500">Elles apparaîtront après les premiers événements de ton équipe.</p>
      </section>
    );
  }
  const pct = (v: number | null) => (v === null ? "-" : `${v} %`);
  const p = stats.perf;
  return (
    <section className="card space-y-4 p-4 sm:p-5">
      <div className="flex items-baseline gap-2">
        <h2 className="flex-1 font-display text-[15px]">Mes stats</h2>
        <span className="text-xs text-muted">{stats.days} derniers jours</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Tile label="Réponses" value={pct(stats.responseRate)} hint={`${stats.responded} sur ${stats.events} événement${stats.events > 1 ? "s" : ""}`} />
        <Tile label="Présence" value={pct(stats.presenceRate)} hint={stats.checked ? `notée sur ${stats.checked}` : "pas encore notée"} />
        <Tile label="Ponctualité" value={pct(stats.punctuality)} hint={stats.unforeseen ? `${stats.unforeseen} absence${stats.unforeseen > 1 ? "s" : ""} imprévue${stats.unforeseen > 1 ? "s" : ""}` : undefined} />
        <Tile label="Équipe" value={`${stats.team.won}V ${stats.team.lost}D`} hint={stats.team.winrate === null ? "pas encore de score" : `${stats.team.winrate} % de victoires`} />
      </div>
      {p && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Tile label="Maps jouées" value={String(p.maps)} hint={p.mvps ? `MVP ${p.mvps} fois` : undefined} />
          {p.kda !== null && <Tile label="KDA" value={p.kda.toFixed(2)} />}
          {p.main && <Tile label={`${p.main.label} moyen`} value={String(p.main.value)} />}
          {p.topPick && <Tile label="Le plus joué" value={p.topPick} />}
        </div>
      )}
      {stats.recent.length > 0 && (
        <div>
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Derniers résultats</h3>
          <ul className="divide-y divide-line text-sm">
            {stats.recent.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-1.5">
                <span className="w-4 text-center text-xs font-bold" style={{ color: OUTCOME[r.outcome].color }}>
                  {OUTCOME[r.outcome].letter}
                </span>
                <span className="w-10 font-mono tabular-nums">
                  {r.scoreUs}-{r.scoreThem}
                </span>
                <span className="min-w-0 flex-1 truncate text-gray-400">{r.title}</span>
                <span className="text-xs text-muted">{new Date(r.start_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
