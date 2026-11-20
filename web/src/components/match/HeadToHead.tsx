import type { HeadToHead as Data } from "@/lib/queries";

const OUTCOME_COLOR = { W: "#4fb07a", L: "#e05a62", D: "#94a3b8" } as const;
const OUTCOME_LETTER = { W: "V", L: "D", D: "N" } as const;

const fmt = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

/** Bilan contre l'adversaire : victoires, défaites, et les dernières rencontres */
export default function HeadToHead({ data }: { data: Data }) {
  const total = data.matches.length;
  return (
    <section className="card space-y-3 p-4 sm:p-5">
      <div className="flex items-baseline gap-3">
        <h2 className="flex-1 font-display text-lg font-semibold">Contre {data.opponent}</h2>
        <a href={`/adversaires?nom=${encodeURIComponent(data.opponent)}`} className="text-xs text-accent hover:underline">
          Fiche adversaire
        </a>
      </div>
      {total === 0 ? (
        <p className="text-sm text-gray-500">Première rencontre enregistrée contre cette équipe.</p>
      ) : (
        <>
          <p className="text-sm text-gray-300">
            {data.wins} victoire{data.wins > 1 ? "s" : ""}, {data.losses} défaite{data.losses > 1 ? "s" : ""}
            {data.draws ? `, ${data.draws} nul${data.draws > 1 ? "s" : ""}` : ""} sur {total} rencontre{total > 1 ? "s" : ""}
          </p>
          <ul className="divide-y divide-line text-sm">
            {data.matches.slice(0, 6).map((m) => (
              <li key={m.id}>
                <a href={`/matchs/${m.id}`} className="flex items-center gap-3 py-2 hover:text-white">
                  <span className="w-5 text-center text-xs font-bold" style={{ color: OUTCOME_COLOR[m.outcome] }}>
                    {OUTCOME_LETTER[m.outcome]}
                  </span>
                  <span className="tabular-nums">
                    {m.scoreUs}-{m.scoreThem}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-gray-400">{m.title}</span>
                  <span className="text-xs text-gray-500">{fmt(m.start_at)}</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
