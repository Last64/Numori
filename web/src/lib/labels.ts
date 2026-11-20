import type { AvailabilityStatus, EventType } from "./constants";

// couleurs des types choisies hors des couleurs des jeux (rouge Valorant, or LoL, orange CS2, bleu Rocket League)
export const EVENT_TYPE_INFO: Record<EventType, { label: string; color: string }> = {
  MATCH: { label: "Match officiel", color: "#d9589c" },
  TOURNAMENT: { label: "Tournoi / Qualif", color: "#c9d1e3" },
  SCRIM: { label: "Scrim", color: "#2fb3a3" },
  TRAINING: { label: "Entraînement", color: "#6aa84f" },
  VOD_REVIEW: { label: "VOD review / Théorie", color: "#4bb7d8" },
  PHYSICAL: { label: "Prépa physique", color: "#a3c45a" },
  MEETING: { label: "Réunion", color: "#8a93c2" },
  OTHER: { label: "Autre", color: "#64748b" },
};

export const AVAILABILITY_INFO: Record<AvailabilityStatus, { label: string; short: string; color: string }> = {
  YES: { label: "Disponible", short: "Dispo", color: "#4fb07a" },
  MAYBE: { label: "Incertain", short: "Incertain", color: "#e0a43a" },
  NO: { label: "Absent", short: "Absent", color: "#e05a62" },
  SUB: { label: "Dispo en remplaçant", short: "Remplaçant", color: "#8b93a7" },
};
