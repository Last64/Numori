import type { RosterStatus } from "@/lib/models";

/** « 4/5 prêts » avec une jauge : verte quand le roster est complet */
export default function RosterMeter({ roster, compact }: { roster: RosterStatus; compact?: boolean }) {
  const color = roster.complete ? "#4fb07a" : roster.ready >= roster.required - 1 ? "#e0a43a" : "#e05a62";
  const pct = Math.min(100, Math.round((roster.ready / roster.required) * 100));
  const label = `${roster.ready}/${roster.required} prêt${roster.ready > 1 ? "s" : ""}`;
  if (compact) {
    return (
      <span className="inline-flex items-center gap-1 rounded px-1.5 py-px text-[10px] font-bold" style={{ background: `color-mix(in oklab, ${color} 15%, var(--surface))`, color }} title={label}>
        {roster.ready}/{roster.required}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-2 text-xs font-semibold" style={{ color }}>
      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-line">
        <span className="block h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </span>
      {label}
    </span>
  );
}
