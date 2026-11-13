export const EVENT_TYPES = ["MATCH", "TOURNAMENT", "SCRIM", "TRAINING", "VOD_REVIEW", "PHYSICAL", "MEETING", "OTHER"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** Types où l'on affronte une autre équipe */
export const COMPETITIVE_TYPES = ["MATCH", "TOURNAMENT", "SCRIM"] as const satisfies readonly EventType[];

/** SUB : le joueur est disponible pour remplacer un titulaire */
export const AVAILABILITY = ["YES", "MAYBE", "NO", "SUB"] as const;
export type AvailabilityStatus = (typeof AVAILABILITY)[number];
