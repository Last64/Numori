/**
 * Tournois : élimination directe (tableau) ou championnat (poule, tout le monde se rencontre).
 * Pas d'accès à la base ici : ces fonctions servent au serveur comme au navigateur.
 */

export type TournamentFormat = "single" | "league";
export type Participant = { id: string; name: string; ours: boolean };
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
  league: { label: "Championnat", hint: "Poule unique : chaque équipe affronte toutes les autres, classement aux points." },
};
export const BEST_OF = [1, 3, 5] as const;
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

/** Matchs joués / à jouer (les exemptions ne comptent pas) et vainqueur s'il est connu */
export function progress(t: Pick<Tournament, "format" | "participants" | "matches">) {
  const real = t.matches.filter((m) => !m.bye);
  const played = real.filter((m) => m.sa !== null && m.sb !== null).length;
  let champion: string | null = null;
  if (t.format === "single") {
    const final = t.matches.reduce<TMatch | null>((f, m) => (!f || m.round > f.round ? m : f), null);
    champion = final ? winnerOf(final) : null;
  } else if (played === real.length && real.length) {
    champion = standings(t)[0]?.id ?? null;
  }
  return { played, total: real.length, champion: t.participants.find((p) => p.id === champion)?.name ?? null };
}

/** Score saisi : entier de 0 à 99, ou vide */
export const score = (v: unknown) => {
  if (v === null || v === "" || v === undefined) return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 && n <= 99 ? n : null;
};
