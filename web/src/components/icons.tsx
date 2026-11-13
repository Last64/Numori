import {
  Bug,
  Check,
  CircleHelp,
  Clapperboard,
  Crosshair,
  Dumbbell,
  Lightbulb,
  Medal,
  Pin,
  Repeat2,
  Scale,
  Siren,
  Swords,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { AvailabilityStatus, EventType } from "@/lib/constants";
import { AVAILABILITY_INFO, EVENT_TYPE_INFO } from "@/lib/labels";
import { ATTENDANCE_INFO, type AttendanceMark } from "@/lib/models";
import type { TicketCategory } from "@/lib/support";

/**
 * Icônes de l'interface (Lucide, au trait). Les emojis restent réservés aux messages envoyés sur Discord.
 */

export const EVENT_TYPE_ICON: Record<EventType, LucideIcon> = {
  MATCH: Trophy,
  TOURNAMENT: Medal,
  SCRIM: Swords,
  TRAINING: Crosshair,
  VOD_REVIEW: Clapperboard,
  PHYSICAL: Dumbbell,
  MEETING: Users,
  OTHER: Pin,
};

export const AVAILABILITY_ICON: Record<AvailabilityStatus, LucideIcon> = { YES: Check, MAYBE: CircleHelp, NO: X, SUB: Repeat2 };

export const CATEGORY_ICON: Record<TicketCategory, LucideIcon> = { BUG: Bug, ROSTER: Siren, DISPUTE: Scale, FEATURE: Lightbulb };

type IconProps = { className?: string; colored?: boolean };

/** Icône du type d'événement, à la couleur du type par défaut */
export function EventTypeIcon({ type, className = "h-3.5 w-3.5", colored = true }: IconProps & { type: EventType }) {
  const Icon = EVENT_TYPE_ICON[type];
  return <Icon className={`inline-block shrink-0 align-[-0.15em] ${className}`} style={colored ? { color: EVENT_TYPE_INFO[type].color } : undefined} aria-hidden />;
}

/** Icône d'une dispo (présent, incertain, absent, remplaçant) */
export function AvailabilityIcon({ status, className = "h-3.5 w-3.5", colored = true }: IconProps & { status: AvailabilityStatus }) {
  const Icon = AVAILABILITY_ICON[status];
  return <Icon className={`inline-block shrink-0 align-[-0.15em] ${className}`} style={colored ? { color: AVAILABILITY_INFO[status].color } : undefined} aria-hidden strokeWidth={2.5} />;
}

export function CategoryIcon({ category, className = "h-4 w-4" }: IconProps & { category: TicketCategory }) {
  const Icon = CATEGORY_ICON[category];
  return <Icon className={`inline-block shrink-0 align-[-0.15em] ${className}`} aria-hidden />;
}

/** Pastille de présence réelle */
export function AttendanceDot({ mark, className = "h-2 w-2" }: { mark: AttendanceMark; className?: string }) {
  return <span className={`inline-block shrink-0 rounded-full ${className}`} style={{ background: ATTENDANCE_INFO[mark].color }} aria-hidden />;
}
