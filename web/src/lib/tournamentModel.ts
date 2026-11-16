/**
 * Tournois : élimination directe, double élimination, championnat (poule unique) ou poules puis phase finale.
 * Pas d'accès à la base ici : ces fonctions servent au serveur comme au navigateur.
 */

export type TournamentFormat = "single" | "league" | "double" | "groups";
export type Participant = { id: string; name: string; ours: boolean; /** poule (format « groups ») */ group?: number };
/**
 * D'où vient une équipe d'un match (double élimination, phase finale après les poules) :
 * le gagnant ou le perdant d'un autre match, ou le n-ième d'une poule. null : personne (place vide, l'autre équipe passe).
 */
export type Src = { m: string; take: "winner" | "loser" } | { group: number; rank: number };
/** W : tableau principal, L : tableau des perdants, F : grande finale, G : match de poule, P : phase finale */
export type Bracket = "W" | "L" | "F" | "G" | "P";
export type TMatch = {
  id: string;
  round: number;
  index: number;
  a: string | null;
  b: string | null;
  /** score (maps gagnées en BO3/BO5, sinon rounds ou buts) */
  sa: number | null;
  sb: number | null;
  /** qualifié d'office faute d'adversaire */
  bye?: boolean;
  /** événement du planning créé pour ce match */
  event_id?: number | null;
  at?: string | null;
  bracket?: Bracket;
  group?: number;
  srcA?: Src | null;
  srcB?: Src | null;
};
export type Tournament = {
  id: number;
  name: string;
  game: string;
  format: TournamentFormat;
  best_of: number;
  team_id: number | null;
  starts_on: string | null;
  /** jeton du lien public en lecture seule (/t/<jeton>), null si le tournoi n'est pas partagé */
  share_token: string | null;
  participants: Participant[];
  matches: TMatch[];
  created_at: string;
  updated_at: string;
};
export type TournamentSummary = Omit<Tournament, "matches" | "participants"> & {
  participant_count: number;
  played: number;
  total: number;
  champion: string | null;
};

export const FORMAT_INFO: Record<TournamentFormat, { label: string; hint: string }> = {
  single: { label: "Élimination directe", hint: "Tableau à élimination : le perdant sort, le gagnant passe au tour suivant." },
  double: { label: "Double élimination", hint: "Une défaite envoie dans le tableau des perdants : il faut perdre deux fois pour sortir." },
  league: { label: "Championnat", hint: "Poule unique : chaque équipe affronte toutes les autres, classement aux points." },
  groups: { label: "Poules puis phase finale", hint: "Plusieurs poules, puis les premiers de chaque poule jouent un tableau à élimination." },
};
export const isFormat = (v: unknown): v is TournamentFormat => typeof v === "string" && v in FORMAT_INFO;
export const BEST_OF = [1, 3, 5, 7] as const;
export const MAX_PARTICIPANTS = 64;

/** Ordre des têtes de série pour un tableau de `size` places : 1 contre 8, 4 contre 5, 2 contre 7… */
export function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const n = order.length * 2;
    order = order.flatMap((s) => [s, n + 1 - s]);
  }
  return order;
}

/** Tableau à élimination directe ; les meilleures têtes de série sont exemptées du premier tour s'il manque des équipes */
export function buildSingle(participants: Participant[]): TMatch[] {
  const size = 2 ** Math.ceil(Math.log2(Math.max(2, participants.length)));
  const order = seedOrder(size);
  const rounds = Math.log2(size);
  const matches: TMatch[] = [];
  for (let r = 0; r < rounds; r++) {
    const count = size / 2 ** (r + 1);
    for (let i = 0; i < count; i++) {
      const base = { id: `r${r}m${i}`, round: r, index: i, a: null, b: null, sa: null, sb: null } as TMatch;
      if (r === 0) {
        base.a = participants[order[2 * i] - 1]?.id ?? null;
        base.b = participants[order[2 * i + 1] - 1]?.id ?? null;
        base.bye = !base.a !== !base.b;
      }
      matches.push(base);
    }
  }
  return propagate(matches);
}

/** Championnat : méthode du cercle, une journée = chaque équipe joue au plus une fois */
export function buildLeague(participants: Participant[]): TMatch[] {
  const ids: (string | null)[] = participants.map((p) => p.id);
  if (ids.length % 2) ids.push(null);
  const n = ids.length;
  const matches: TMatch[] = [];
  let rotating = ids.slice(1);
  for (let r = 0; r < n - 1; r++) {
    const line = [ids[0], ...rotating];
    let index = 0;
    for (let i = 0; i < n / 2; i++) {
      const a = line[i];
      const b = line[n - 1 - i];
      if (a && b) matches.push({ id: `r${r}m${index}`, round: r, index: index++, a, b, sa: null, sb: null });
    }
    rotating = [rotating[rotating.length - 1], ...rotating.slice(0, -1)];
  }
  return matches;
}

/** Gagnant d'un match, ou null tant qu'il n'est pas décidé (une égalité ne qualifie personne) */
export function winnerOf(m: TMatch): string | null {
  if (m.bye) return m.a ?? m.b;
  if (!m.a || !m.b || m.sa === null || m.sb === null || m.sa === m.sb) return null;
  return m.sa > m.sb ? m.a : m.b;
}

/** Fait monter les gagnants dans le tableau ; un match dont l'affiche change perd son score */
export function propagate(matches: TMatch[]): TMatch[] {
  const out = matches.map((m) => ({ ...m }));
  const at = (r: number, i: number) => out.find((m) => m.round === r && m.index === i);
  const rounds = Math.max(0, ...out.map((m) => m.round));
  for (let r = 1; r <= rounds; r++) {
    for (const m of out.filter((x) => x.round === r)) {
      const a = winnerOf(at(r - 1, 2 * m.index)!) ;
      const b = winnerOf(at(r - 1, 2 * m.index + 1)!);
      if (a !== m.a || b !== m.b) {
        m.a = a;
        m.b = b;
        m.sa = null;
        m.sb = null;
      }
    }
  }
  return out;
}

/** Nom du tour d'un tableau : finale, demies, quarts… */
export function roundLabel(format: TournamentFormat, round: number, rounds: number) {
  if (format === "league") return `Journée ${round + 1}`;
  const fromEnd = rounds - 1 - round;
  return ["Finale", "Demi-finales", "Quarts de finale", "Huitièmes de finale", "Seizièmes de finale"][fromEnd] ?? `Tour ${round + 1}`;
}

export type Standing = { id: string; name: string; ours: boolean; played: number; won: number; drawn: number; lost: number; points: number; scored: number; conceded: number };

/** Classement du championnat : 3 points la victoire, 1 le nul ; départage à la différence puis au score marqué */
export function standings(t: Pick<Tournament, "participants" | "matches">): Standing[] {
  const rows = new Map(t.participants.map((p) => [p.id, { id: p.id, name: p.name, ours: p.ours, played: 0, won: 0, drawn: 0, lost: 0, points: 0, scored: 0, conceded: 0 }]));
  for (const m of t.matches) {
    if (!m.a || !m.b || m.sa === null || m.sb === null) continue;
    const A = rows.get(m.a);
    const B = rows.get(m.b);
    if (!A || !B) continue;
    A.played++;
    B.played++;
    A.scored += m.sa;
    A.conceded += m.sb;
    B.scored += m.sb;
    B.conceded += m.sa;
    if (m.sa === m.sb) {
      A.drawn++;
      B.drawn++;
      A.points++;
      B.points++;
    } else {
      const [w, l] = m.sa > m.sb ? [A, B] : [B, A];
      w.won++;
      w.points += 3;
      l.lost++;
    }
  }
  return [...rows.values()].sort((x, y) => y.points - x.points || y.scored - y.conceded - (x.scored - x.conceded) || y.scored - x.scored || x.name.localeCompare(y.name));
}

/** Le match qui désigne le vainqueur : finale du tableau, grande finale, finale de la phase finale (rien en championnat) */
export function finalMatch(t: Pick<Tournament, "format" | "matches">): TMatch | null {
  if (t.format === "league") return null;
  if (t.format === "double") return t.matches.find((m) => m.bracket === "F") ?? null;
  const pool = t.format === "groups" ? t.matches.filter((m) => m.bracket === "P") : t.matches;
  return pool.reduce<TMatch | null>((f, m) => (!f || m.round > f.round ? m : f), null);
}

/** Matchs joués / à jouer (les exemptions ne comptent pas) et vainqueur s'il est connu */
export function progress(t: Pick<Tournament, "format" | "participants" | "matches">) {
  const real = t.matches.filter((m) => !m.bye);
  const played = real.filter((m) => m.sa !== null && m.sb !== null).length;
  let champion: string | null = null;
  if (t.format === "league") {
    if (played === real.length && real.length) champion = standings(t)[0]?.id ?? null;
  } else {
    const final = finalMatch(t);
    champion = final ? winnerOf(final) : null;
  }
  return { played, total: real.length, champion: t.participants.find((p) => p.id === champion)?.name ?? null };
}

/** Un nul n'est possible qu'en championnat et en match de poule : ailleurs il faut un vainqueur */
export const allowsDraw = (t: Pick<Tournament, "format">, m: TMatch) => t.format === "league" || m.bracket === "G";

/* ---------------------------------------------------------------- double élimination */

const NONE = { id: null, final: true } as const;
const UNKNOWN = { id: null, final: false } as const;
type Resolved = { id: string | null; final: boolean };

/**
 * Double élimination pour 2 à 64 équipes. Tableau principal comme en élimination directe ; le perdant d'un tour y descend
 * dans le tableau des perdants, en ordre inversé un tour sur deux pour éviter de rejouer tout de suite le même adversaire.
 * Grande finale entre le vainqueur du tableau principal et celui du tableau des perdants (sans seconde finale).
 */
export function buildDouble(participants: Participant[]): TMatch[] {
  const size = 2 ** Math.ceil(Math.log2(Math.max(2, participants.length)));
  const k = Math.log2(size);
  const order = seedOrder(size);
  const ms: TMatch[] = [];
  const blank = (id: string, bracket: Bracket, round: number, index: number): TMatch => ({ id, bracket, round, index, a: null, b: null, sa: null, sb: null });
  const W = (m: string): Src => ({ m, take: "winner" });
  const L = (m: string): Src => ({ m, take: "loser" });

  for (let r = 0; r < k; r++) {
    for (let i = 0; i < size / 2 ** (r + 1); i++) {
      const m = blank(`w${r}m${i}`, "W", r, i);
      if (r === 0) {
        m.a = participants[order[2 * i] - 1]?.id ?? null;
        m.b = participants[order[2 * i + 1] - 1]?.id ?? null;
        m.bye = !m.a !== !m.b || (!m.a && !m.b);
      } else {
        m.srcA = W(`w${r - 1}m${2 * i}`);
        m.srcB = W(`w${r - 1}m${2 * i + 1}`);
      }
      ms.push(m);
    }
  }

  let lastLoser = "";
  if (k >= 2) {
    let lr = 0;
    // premier tour des perdants : les perdants du premier tour, deux par deux
    for (let i = 0; i < size / 4; i++) ms.push({ ...blank(`l${lr}m${i}`, "L", lr, i), srcA: L(`w0m${2 * i}`), srcB: L(`w0m${2 * i + 1}`) });
    for (let j = 1; j < k; j++) {
      // ceux qui restent rencontrent les perdants du tour j du tableau principal
      lr++;
      const count = size / 2 ** (j + 1);
      for (let i = 0; i < count; i++) {
        const drop = j % 2 ? count - 1 - i : i;
        ms.push({ ...blank(`l${lr}m${i}`, "L", lr, i), srcA: W(`l${lr - 1}m${i}`), srcB: L(`w${j}m${drop}`) });
      }
      if (j < k - 1) {
        // puis s'affrontent entre eux
        lr++;
        for (let i = 0; i < count / 2; i++) ms.push({ ...blank(`l${lr}m${i}`, "L", lr, i), srcA: W(`l${lr - 1}m${2 * i}`), srcB: W(`l${lr - 1}m${2 * i + 1}`) });
      }
    }
    lastLoser = `l${lr}m0`;
  }
  ms.push({ ...blank("gf", "F", 0, 0), srcA: W(`w${k - 1}m0`), srcB: lastLoser ? W(lastLoser) : L(`w${k - 1}m0`) });
  return advance({ format: "double", participants, matches: ms });
}

/* ---------------------------------------------------------------- poules puis phase finale */

export const GROUP_NAMES = "ABCDEFGH";

/**
 * `groups` poules (2 à 8) réparties en serpentin selon l'ordre de la liste, chacune en championnat ;
 * les `qualified` premiers de chaque poule jouent une phase finale à élimination directe, croisée (1er A contre 2e B…).
 */
export function buildGroups(participants: Participant[], groups: number, qualified: number): { participants: Participant[]; matches: TMatch[] } {
  const placed = participants.map((p, s) => {
    const row = Math.floor(s / groups);
    const col = s % groups;
    return { ...p, group: row % 2 === 0 ? col : groups - 1 - col };
  });
  const ms: TMatch[] = [];
  for (let g = 0; g < groups; g++) {
    for (const m of buildLeague(placed.filter((p) => p.group === g))) {
      ms.push({ ...m, id: `g${g}${m.id}`, bracket: "G", group: g });
    }
  }
  // têtes de série de la phase finale : tous les premiers, puis tous les deuxièmes…
  const seeds: Src[] = [];
  for (let rank = 0; rank < qualified; rank++) for (let g = 0; g < groups; g++) seeds.push({ group: g, rank });
  const size = 2 ** Math.ceil(Math.log2(Math.max(2, seeds.length)));
  const order = seedOrder(size);
  const rounds = Math.log2(size);
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < size / 2 ** (r + 1); i++) {
      const m: TMatch = { id: `p${r}m${i}`, bracket: "P", round: r, index: i, a: null, b: null, sa: null, sb: null };
      if (r === 0) {
        m.srcA = seeds[order[2 * i] - 1] ?? null;
        m.srcB = seeds[order[2 * i + 1] - 1] ?? null;
      } else {
        m.srcA = { m: `p${r - 1}m${2 * i}`, take: "winner" };
        m.srcB = { m: `p${r - 1}m${2 * i + 1}`, take: "winner" };
      }
      ms.push(m);
    }
  }
  return { participants: placed, matches: advance({ format: "groups", participants: placed, matches: ms }) };
}

/** Classement d'une poule (mêmes règles que le championnat) */
export function groupStandings(t: Pick<Tournament, "participants" | "matches">, group: number): Standing[] {
  return standings({ participants: t.participants.filter((p) => p.group === group), matches: t.matches.filter((m) => m.bracket === "G" && m.group === group) });
}

/* ---------------------------------------------------------------- avancement */

function resolve(src: Src | null | undefined, byId: Map<string, TMatch>, t: Pick<Tournament, "participants" | "matches">): Resolved {
  if (src === null || src === undefined) return NONE;
  if ("group" in src) {
    const games = t.matches.filter((m) => m.bracket === "G" && m.group === src.group);
    if (games.some((m) => m.sa === null || m.sb === null)) return UNKNOWN;
    return { id: groupStandings(t, src.group)[src.rank]?.id ?? null, final: true };
  }
  const m = byId.get(src.m);
  if (!m) return NONE;
  if (m.bye) return src.take === "winner" ? { id: m.a ?? m.b, final: true } : NONE;
  const w = winnerOf(m);
  if (!w) return UNKNOWN;
  return { id: src.take === "winner" ? w : w === m.a ? m.b : m.a, final: true };
}

/** Pour les matchs reliés à d'autres : affiche connue, exemption si une seule équipe arrive, score effacé si l'affiche change */
function propagateLinked(t: Pick<Tournament, "participants" | "matches">): TMatch[] {
  const out = t.matches.map((m) => ({ ...m }));
  const byId = new Map(out.map((m) => [m.id, m]));
  const view = { participants: t.participants, matches: out };
  // les matchs sont rangés pour qu'un match vienne toujours après ceux dont il dépend
  for (const m of out) {
    if (m.srcA === undefined && m.srcB === undefined) continue;
    const A = resolve(m.srcA, byId, view);
    const B = resolve(m.srcB, byId, view);
    const bye = A.final && B.final && (!A.id || !B.id);
    if (A.id !== m.a || B.id !== m.b || bye !== !!m.bye) {
      m.a = A.id;
      m.b = B.id;
      m.sa = null;
      m.sb = null;
    }
    m.bye = bye || undefined;
  }
  return out;
}

/** Fait avancer le tournoi après un score : chaque format a ses règles */
export function advance(t: Pick<Tournament, "format" | "participants" | "matches">): TMatch[] {
  if (t.format === "single") return propagate(t.matches);
  if (t.format === "double" || t.format === "groups") return propagateLinked(t);
  return t.matches;
}

/** Nom d'un match pour le planning et l'affichage : « Demi-finales », « Tableau des perdants, tour 2 », « Poule B, journée 1 »… */
export function matchLabel(t: Pick<Tournament, "format" | "matches">, m: TMatch): string {
  const roundsOf = (b?: Bracket) => Math.max(...t.matches.filter((x) => x.bracket === b).map((x) => x.round)) + 1;
  switch (m.bracket) {
    case "G":
      return `Poule ${GROUP_NAMES[m.group ?? 0]}, journée ${m.round + 1}`;
    case "P":
      return roundLabel("single", m.round, roundsOf("P"));
    case "W":
      return m.round === roundsOf("W") - 1 ? "Finale du tableau principal" : `Tableau principal, ${roundLabel("single", m.round, roundsOf("W")).toLowerCase()}`;
    case "L":
      return m.round === roundsOf("L") - 1 ? "Finale des perdants" : `Tableau des perdants, tour ${m.round + 1}`;
    case "F":
      return "Grande finale";
    default:
      return roundLabel(t.format, m.round, Math.max(...t.matches.map((x) => x.round)) + 1);
  }
}

/** Score saisi : entier de 0 à 99, ou vide */
export const score = (v: unknown) => {
  if (v === null || v === "" || v === undefined) return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 && n <= 99 ? n : null;
};
