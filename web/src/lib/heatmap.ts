/**
 * Grille hebdomadaire de dispos : du lundi au dimanche, de 18:00 à minuit, par créneaux de 30 min.
 * Les créneaux sont en heure locale (celle du club) : jour 0 = lundi, créneau 0 = 18:00.
 */

export const DAYS = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."] as const;
export const FIRST_HOUR = 18;
export const SLOT_MINUTES = 30;
export const SLOT_COUNT = 12;

export const SLOT_STATUSES = ["YES", "MAYBE", "NO"] as const;
export type SlotStatus = (typeof SLOT_STATUSES)[number];
export const SLOT_INFO: Record<SlotStatus, { label: string; color: string }> = {
  YES: { label: "Disponible", color: "#4f9e72" },
  MAYBE: { label: "Incertain", color: "#cf9440" },
  NO: { label: "Indisponible", color: "#d0595f" },
};
export const isSlotStatus = (v: unknown): v is SlotStatus => typeof v === "string" && (SLOT_STATUSES as readonly string[]).includes(v);

export type Slot = { player_id: number; day: number; slot: number; status: SlotStatus };

const pad = (n: number) => String(n).padStart(2, "0");

/** Lundi de la semaine de `d`, au format AAAA-MM-JJ (heure locale) */
export function weekStartOf(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

export const isWeekStart = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00`).getDay() === 1;

export function shiftWeek(weekStart: string, weeks: number) {
  const d = new Date(`${weekStart}T00:00`);
  d.setDate(d.getDate() + weeks * 7);
  return weekStartOf(d);
}

export function slotLabel(slot: number) {
  const minutes = FIRST_HOUR * 60 + slot * SLOT_MINUTES;
  return `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
}

/** Début du créneau en Date locale */
export function slotStart(weekStart: string, day: number, slot: number) {
  const d = new Date(`${weekStart}T00:00`);
  d.setDate(d.getDate() + day);
  d.setMinutes(FIRST_HOUR * 60 + slot * SLOT_MINUTES);
  return d;
}

export const slotKey = (day: number, slot: number) => `${day}:${slot}`;

/**
 * Pour chaque créneau : combien de titulaires et de remplaçants sont disponibles.
 * `full` = la lineup est jouable (au moins `required` joueurs dispos).
 */
export function consolidate(slots: Slot[], players: { id: number; is_sub: number }[], required: number) {
  const out = new Map<string, { yes: number; maybe: number; starters: number; full: boolean }>();
  for (let day = 0; day < 7; day++) {
    for (let slot = 0; slot < SLOT_COUNT; slot++) {
      const here = slots.filter((s) => s.day === day && s.slot === slot);
      const yesIds = new Set(here.filter((s) => s.status === "YES").map((s) => s.player_id));
      const yes = players.filter((p) => yesIds.has(p.id)).length;
      out.set(slotKey(day, slot), {
        yes,
        maybe: here.filter((s) => s.status === "MAYBE").length,
        starters: players.filter((p) => !p.is_sub && yesIds.has(p.id)).length,
        full: yes >= required,
      });
    }
  }
  return out;
}

/** Plages d'au moins `minSlots` créneaux consécutifs jouables, pour proposer un scrim */
export function playableWindows(cells: ReturnType<typeof consolidate>, minSlots = 2) {
  const windows: { day: number; from: number; to: number }[] = [];
  for (let day = 0; day < 7; day++) {
    let start = -1;
    for (let slot = 0; slot <= SLOT_COUNT; slot++) {
      const full = slot < SLOT_COUNT && cells.get(slotKey(day, slot))?.full;
      if (full && start < 0) start = slot;
      if (!full && start >= 0) {
        if (slot - start >= minSlots) windows.push({ day, from: start, to: slot });
        start = -1;
      }
    }
  }
  return windows;
}

export type Suggestion = {
  day: number;
  from: number;
  /** créneau de fin, exclu */
  to: number;
  /** "full" : toute la lineup est dispo ; "maybe" : jouable si les incertains viennent ; "short" : il manque des joueurs */
  level: "full" | "maybe" | "short";
  /** joueurs dispos sur toute la plage */
  sure: string[];
  /** incertains sur au moins un créneau de la plage, sans être indispos */
  uncertain: string[];
  /** joueurs qui manqueraient pour compléter la lineup */
  missing: number;
};

/**
 * Meilleurs créneaux de `length` demi-heures pour une équipe :
 * d'abord ceux où toute la lineup est dispo, puis ceux qui dépendent d'incertains, puis ceux où il manque 1 ou 2 joueurs.
 * À niveau égal : plus de titulaires sûrs, moins d'incertains, puis le plus tôt dans la semaine.
 * Les créneaux passés et ceux déjà pris par un événement de l'équipe sont écartés ; les propositions ne se chevauchent pas.
 */
export function suggestSlots(opts: {
  slots: Slot[];
  players: { id: number; name: string; is_sub: number }[];
  required: number;
  length: number;
  isBlocked: (day: number, slot: number) => boolean;
  max?: number;
}): Suggestion[] {
  const { slots, players, required, length, isBlocked, max = 5 } = opts;
  const status = new Map(slots.map((s) => [`${s.player_id}:${s.day}:${s.slot}`, s.status]));
  const candidates: { s: Suggestion; score: number }[] = [];
  for (let day = 0; day < 7; day++) {
    for (let from = 0; from + length <= SLOT_COUNT; from++) {
      const range = Array.from({ length }, (_, i) => from + i);
      if (range.some((slot) => isBlocked(day, slot))) continue;
      const sure: typeof players = [];
      const uncertain: typeof players = [];
      for (const p of players) {
        const st = range.map((slot) => status.get(`${p.id}:${day}:${slot}`));
        if (st.every((s) => s === "YES")) sure.push(p);
        else if (st.every((s) => s === "YES" || s === "MAYBE")) uncertain.push(p);
      }
      const missing = Math.max(0, required - sure.length - uncertain.length);
      const level = sure.length >= required ? "full" : missing === 0 ? "maybe" : "short";
      if (missing > 2 || sure.length === 0) continue;
      const starters = sure.filter((p) => !p.is_sub).length;
      // niveau d'abord, puis titulaires sûrs, puis le moins de monde à attendre
      const score = { full: 3, maybe: 2, short: 1 }[level] * 10_000 - missing * 1_000 + starters * 100 + Math.min(sure.length, required) * 10 - (level === "full" ? 0 : uncertain.length);
      candidates.push({
        score,
        s: { day, from, to: from + length, level, missing, sure: sure.map((p) => p.name), uncertain: level === "full" ? [] : uncertain.map((p) => p.name) },
      });
    }
  }
  candidates.sort((a, b) => b.score - a.score || a.s.day - b.s.day || a.s.from - b.s.from);
  const picked: Suggestion[] = [];
  for (const { s } of candidates) {
    if (picked.length >= max) break;
    if (picked.some((p) => p.day === s.day && s.from < p.to && p.from < s.to)) continue;
    picked.push(s);
  }
  return picked;
}
