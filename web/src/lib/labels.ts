import type { AvailabilityStatus, EventType } from "./constants";

export const EVENT_TYPE_INFO: Record<EventType, { label: string; color: string }> = {
  MATCH: { label: "Match officiel", color: "#d0595f" },
  TOURNAMENT: { label: "Tournoi / Qualif", color: "#c4607a" },
  SCRIM: { label: "Scrim", color: "#cf9440" },
  TRAINING: { label: "Entraînement", color: "#4f9e72" },
  VOD_REVIEW: { label: "VOD review / Théorie", color: "#5b84c9" },
  PHYSICAL: { label: "Prépa physique", color: "#4a9a93" },
  MEETING: { label: "Réunion", color: "#8a75c2" },
  OTHER: { label: "Autre", color: "#64748b" },
};

export const AVAILABILITY_INFO: Record<AvailabilityStatus, { label: string; short: string; color: string }> = {
  YES: { label: "Disponible", short: "Dispo", color: "#4f9e72" },
  MAYBE: { label: "Incertain", short: "Incertain", color: "#cf9440" },
  NO: { label: "Absent", short: "Absent", color: "#d0595f" },
  SUB: { label: "Dispo en remplaçant", short: "Remplaçant", color: "#8b93a7" },
};
