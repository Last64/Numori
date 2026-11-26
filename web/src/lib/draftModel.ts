/**
 * Drafts LoL : carnet d’onglets (scénarios, games d’une série, fearless), lanes, joueurs et pools de champions.
 * Sans import : partagé par le site, l API et les tests.
 */
const num = (v: unknown, min = 0, max = 1000) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : min;
};
/** id Data Dragon d’un champion : « Ahri », « MonkeyKing »… */
const champId = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9]{1,30}$/.test(v) ? v : null);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export type DraftSide = "blue" | "red";
type PerSide<T> = { blue: T[]; red: T[] };

export const LANES = ["top", "jungle", "mid", "adc", "support"] as const;
export type Lane = (typeof LANES)[number];
export const LANE_LABELS: Record<Lane, string> = { top: "Top", jungle: "Jungle", mid: "Mid", adc: "ADC", support: "Support" };

/**
 * Une draft LoL (un onglet du carnet) : 5 bans et 5 picks par côté (null = pas encore choisi),
 * la lane de chaque pick, et pour notre côté le joueur qui le prend.
 * `game` : numéro de la game dans la série ; plusieurs onglets de la même game = plusieurs scénarios.
 * `played` : la draft réellement jouée de cette game (en fearless, ses picks sont bloqués pour les games suivantes).
 */
export type Draft = {
  name: string;
  game: number;
  played: boolean;
  /** notre côté, null si on ne sait pas encore */
  us: DraftSide | null;
  blueName: string;
  redName: string;
  bans: PerSide<string | null>;
  picks: PerSide<string | null>;
  lanes: PerSide<Lane | null>;
  players: PerSide<number | null>;
  notes: string;
};

/** Carnet de drafts d'un tableau : scénarios et games d'une série, en fearless ou non */
export type DraftBook = { fearless: boolean; tabs: Draft[] };
export const MAX_DRAFT_TABS = 15;
export type DraftStep = { side: DraftSide; kind: "bans" | "picks"; i: number };

/** Ordre des drafts en tournoi : 6 bans, 6 picks, 4 bans, 4 picks */
export const DRAFT_STEPS: DraftStep[] = [
  ...[0, 1, 2].flatMap((i) => [{ side: "blue", kind: "bans", i } as const, { side: "red", kind: "bans", i } as const]),
  { side: "blue", kind: "picks", i: 0 },
  { side: "red", kind: "picks", i: 0 },
  { side: "red", kind: "picks", i: 1 },
  { side: "blue", kind: "picks", i: 1 },
  { side: "blue", kind: "picks", i: 2 },
  { side: "red", kind: "picks", i: 2 },
  { side: "red", kind: "bans", i: 3 },
  { side: "blue", kind: "bans", i: 3 },
  { side: "red", kind: "bans", i: 4 },
  { side: "blue", kind: "bans", i: 4 },
  { side: "red", kind: "picks", i: 3 },
  { side: "blue", kind: "picks", i: 3 },
  { side: "blue", kind: "picks", i: 4 },
  { side: "red", kind: "picks", i: 4 },
];

const five = <T,>(): PerSide<T | null> => ({ blue: Array(5).fill(null), red: Array(5).fill(null) });

export const emptyDraft = (blueName = "Bleu", redName = "Rouge", opts: { us?: DraftSide | null; game?: number; name?: string } = {}): Draft => ({
  name: opts.name ?? `Game ${opts.game ?? 1}`,
  game: opts.game ?? 1,
  played: false,
  us: opts.us ?? null,
  blueName,
  redName,
  bans: five<string>(),
  picks: five<string>(),
  // lanes dans l'ordre habituel, modifiables
  lanes: { blue: [...LANES], red: [...LANES] },
  players: five<number>(),
  notes: "",
});

export const emptyDraftBook = (blueName = "Bleu", redName = "Rouge", us: DraftSide | null = null): DraftBook => ({
  fearless: false,
  tabs: [emptyDraft(blueName, redName, { us })],
});

/** Fearless : champions déjà pris (par les deux équipes) dans les drafts jouées des games précédentes */
export function lockedChampions(book: DraftBook, tab: Draft): Set<string> {
  if (!book.fearless) return new Set();
  return new Set(
    book.tabs
      .filter((t) => t.played && t.game < tab.game)
      .flatMap((t) => [...t.picks.blue, ...t.picks.red])
      .filter((c): c is string => !!c),
  );
}

/** Pool de champions d'un joueur : 1 confort, 2 jouable, 3 en apprentissage */
export type PoolTier = 1 | 2 | 3;
export type PoolEntry = { c: string; t: PoolTier };
export const POOL_TIERS: Record<PoolTier, string> = { 1: "Confort", 2: "Jouable", 3: "En apprentissage" };
export const MAX_POOL = 40;

const laneOf = (v: unknown): Lane | null => ((LANES as readonly unknown[]).includes(v) ? (v as Lane) : null);
const playerId = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 ? (v as number) : null);

function sanitizeTab(raw: unknown): Draft {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const pair = <T,>(v: unknown, f: (x: unknown) => T | null, fallback?: PerSide<T | null>): PerSide<T | null> => {
    const o = (v && typeof v === "object" ? v : null) as Record<string, unknown> | null;
    if (!o && fallback) return fallback;
    const list = (side: unknown) => Array.from({ length: 5 }, (_, i) => f(Array.isArray(side) ? side[i] : null));
    return { blue: list(o?.blue), red: list(o?.red) };
  };
  const game = num(r.game, 1, 5);
  const d: Draft = {
    name: text(r.name, 30) || `Game ${game}`,
    game,
    played: r.played === true,
    us: r.us === "blue" || r.us === "red" ? r.us : null,
    blueName: text(r.blueName, 40) || "Bleu",
    redName: text(r.redName, 40) || "Rouge",
    bans: pair(r.bans, champId),
    picks: pair(r.picks, champId),
    // anciennes drafts sans lanes : l'ordre habituel
    lanes: pair(r.lanes, laneOf, { blue: [...LANES], red: [...LANES] }),
    players: pair(r.players, playerId),
    notes: text(r.notes, 2000),
  };
  // un champion ne peut apparaître qu'une fois dans une draft
  const seen = new Set<string>();
  for (const kind of ["bans", "picks"] as const)
    for (const side of ["blue", "red"] as const)
      d[kind][side] = d[kind][side].map((c) => {
        if (!c || seen.has(c)) return null;
        seen.add(c);
        return c;
      });
  return d;
}

/** Carnet de drafts ; une draft de l'ancien format (sans onglets) devient le premier onglet */
export function sanitizeDraft(raw: unknown): DraftBook {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const list = Array.isArray(r.tabs) ? r.tabs : raw && typeof raw === "object" ? [raw] : [];
  const tabs = list.slice(0, MAX_DRAFT_TABS).map((t) => sanitizeTab(t));
  return { fearless: r.fearless === true, tabs: tabs.length ? tabs : [emptyDraft()] };
}

export function sanitizePool(raw: unknown): PoolEntry[] {
  const seen = new Set<string>();
  const out: PoolEntry[] = [];
  for (const e of Array.isArray(raw) ? raw : []) {
    const r = (e && typeof e === "object" ? e : {}) as Record<string, unknown>;
    const c = champId(r.c);
    if (!c || seen.has(c) || out.length >= MAX_POOL) continue;
    seen.add(c);
    out.push({ c, t: r.t === 2 || r.t === 3 ? r.t : 1 });
  }
  return out;
}

/** Pool enregistré en JSON dans la fiche du joueur */
export function parsePool(json: string | null | undefined): PoolEntry[] {
  try {
    return json ? sanitizePool(JSON.parse(json)) : [];
  } catch {
    return [];
  }
}

/** Prochaine étape de draft à remplir (null quand tout est choisi) */
export function nextDraftStep(d: Draft): DraftStep | null {
  return DRAFT_STEPS.find((s) => !d[s.kind][s.side][s.i]) ?? null;
}
