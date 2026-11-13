import { ArrowDown, ArrowUp, Minus, TriangleAlert, type LucideIcon } from "lucide-react";
import { PRIORITY_INFO, STATUS_INFO, type TicketPriority, type TicketStatus } from "@/lib/support";

const ICON: Record<TicketPriority, LucideIcon> = { LOW: ArrowDown, MEDIUM: Minus, HIGH: ArrowUp, CRITICAL: TriangleAlert };

/** Urgence lisible d'un coup d'œil : icône + couleur ; « Critique » pulse */
export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const p = PRIORITY_INFO[priority];
  const Icon = ICON[priority];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide`}
      style={{ color: p.color, borderColor: `color-mix(in oklab, ${p.color} 40%, var(--surface))`, background: `color-mix(in oklab, ${p.color} 10%, var(--surface))` }}
    >
      <Icon className="h-3 w-3" aria-hidden strokeWidth={3} /> {p.label}
    </span>
  );
}

export function StatusPill({ status }: { status: TicketStatus }) {
  const s = STATUS_INFO[status];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold" style={{ color: s.color, background: `color-mix(in oklab, ${s.color} 12%, var(--surface))` }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
      {s.label}
    </span>
  );
}

/** « il y a 5 min », « il y a 2 j » */
export function timeAgo(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  return `il y a ${Math.round(h / 24)} j`;
}
