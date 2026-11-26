import type { DraftBook } from "./draftModel";
import { getGame } from "./games";

export * from "./draftModel";

/**
 * Modèle des tableaux de strat, sans accès à la base (utilisable côté navigateur).
 * Un tableau est soit une carte (une ou plusieurs étapes dessinées sur la minimap),
 * soit une draft LoL (bans et picks).
 * Les positions sont dans un repère 0..1000 posé sur la minimap carrée.
 */

export type BoardGame = "valorant" | "lol" | "cs2";
export type BoardKind = "map" | "draft";
export type BoardSide = "ATK" | "DEF";
export type BoardTeam = "us" | "them";

export const LOL_MAP = "Faille de l'invocateur";

/** Par jeu : maps proposées, nom des deux côtés et des deux équipes, couleurs */
export const BOARD_GAMES: Record<
  BoardGame,
  { name: string; maps: readonly string[]; sides: Record<BoardSide, string>; teams: Record<BoardTeam, string>; colors: Record<BoardTeam, string> }
> = {
  valorant: {
    name: "Valorant",
    maps: getGame("valorant").maps,
    sides: { ATK: "Attaque", DEF: "Défense" },
    teams: { us: "Nous", them: "Adversaires" },
    colors: { us: "#4fb07a", them: "#e05a62" },
  },
  lol: {
    name: "League of Legends",
    maps: [LOL_MAP],
    sides: { ATK: "Côté bleu", DEF: "Côté rouge" },
    teams: { us: "Bleu", them: "Rouge" },
    colors: { us: "#3b82f6", them: "#e05a62" },
  },
  cs2: {
    name: "Counter-Strike 2",
    maps: getGame("cs2").maps,
    sides: { ATK: "T", DEF: "CT" },
    teams: { us: "T", them: "CT" },
    colors: { us: "#eab308", them: "#3b82f6" },
  },
};

export const isBoardGame = (g: unknown): g is BoardGame => g === "valorant" || g === "lol" || g === "cs2";

/** Utilitaires génériques : grenades CS2, balises LoL */
export const UTILS = {
  smoke: { label: "Smoke", game: "cs2" },
  flash: { label: "Flash", game: "cs2" },
  molly: { label: "Molotov", game: "cs2" },
  he: { label: "HE", game: "cs2" },
  ward: { label: "Balise", game: "lol" },
  pink: { label: "Balise de contrôle", game: "lol" },
} as const;
export type UtilKind = keyof typeof UTILS;

export type ItemBase = { id: string; x: number; y: number };
export type BoardItem =
  | (ItemBase & { k: "agent"; agent: string; team: BoardTeam })
  | (ItemBase & { k: "ability"; agent: string; slot: string; team: BoardTeam })
  | (ItemBase & { k: "champion"; champ: string; team: BoardTeam })
  | (ItemBase & { k: "player"; label: string; team: BoardTeam })
  | (ItemBase & { k: "util"; util: UtilKind; team: BoardTeam })
  | (ItemBase & { k: "zone"; r: number; color: string })
  | (ItemBase & { k: "path"; points: [number, number][]; color: string; arrow: boolean })
  | (ItemBase & { k: "text"; text: string; color: string })
  | (ItemBase & { k: "spike" });
export type BoardPage = { name: string; items: BoardItem[] };


export type Board = {
  id: number;
  game: BoardGame;
  kind: BoardKind;
  title: string;
  map: string;
  side: BoardSide;
  team_id: number | null;
  event_id: number | null;
  pages: BoardPage[];
  draft: DraftBook | null;
  created_at: string;
  updated_at: string;
};
export type BoardSummary = Omit<Board, "pages" | "draft"> & { page_count: number; team_name: string | null; event_title: string | null };

export const MAX_PAGES = 12;
const MAX_ITEMS = 300;
const MAX_POINTS = 400;

const num = (v: unknown, min = 0, max = 1000) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : min;
};
const color = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : "#ffffff");
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v.toLowerCase() : null);
/** id Data Dragon d'un champion : « Ahri », « MonkeyKing »… */
const champId = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9]{1,30}$/.test(v) ? v : null);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const team = (v: unknown): BoardTeam => (v === "them" ? "them" : "us");

function sanitizeItem(raw: unknown, i: number): BoardItem | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const base = { id: text(r.id, 24) || `i${i}`, x: num(r.x), y: num(r.y) };
  switch (r.k) {
    case "agent": {
      const agent = uuid(r.agent);
      return agent ? { ...base, k: "agent", agent, team: team(r.team) } : null;
    }
    case "ability": {
      const agent = uuid(r.agent);
      const slot = text(r.slot, 20);
      return agent && /^[A-Za-z0-9]+$/.test(slot) ? { ...base, k: "ability", agent, slot, team: team(r.team) } : null;
    }
    case "champion": {
      const champ = champId(r.champ);
      return champ ? { ...base, k: "champion", champ, team: team(r.team) } : null;
    }
    case "player": {
      const label = text(r.label, 3);
      return label ? { ...base, k: "player", label, team: team(r.team) } : null;
    }
    case "util":
      return typeof r.util === "string" && r.util in UTILS ? { ...base, k: "util", util: r.util as UtilKind, team: team(r.team) } : null;
    case "zone":
      return { ...base, k: "zone", r: num(r.r, 4, 400), color: color(r.color) };
    case "path": {
      const points = (Array.isArray(r.points) ? r.points : [])
        .filter((p): p is unknown[] => Array.isArray(p) && p.length === 2)
        .slice(0, MAX_POINTS)
        .map(([x, y]) => [num(x), num(y)] as [number, number]);
      return points.length >= 2 ? { ...base, k: "path", points, color: color(r.color), arrow: r.arrow === true } : null;
    }
    case "text": {
      const t = text(r.text, 80);
      return t ? { ...base, k: "text", text: t, color: color(r.color) } : null;
    }
    case "spike":
      return { ...base, k: "spike" };
    default:
      return null;
  }
}

export function sanitizePages(raw: unknown): BoardPage[] {
  const pages = (Array.isArray(raw) ? raw : []).slice(0, MAX_PAGES).map((p, n) => {
    const r = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
    const items = (Array.isArray(r.items) ? r.items : [])
      .slice(0, MAX_ITEMS)
      .map(sanitizeItem)
      .filter((x): x is BoardItem => !!x);
    return { name: text(r.name, 40) || `Étape ${n + 1}`, items };
  });
  return pages.length ? pages : [{ name: "Étape 1", items: [] }];
}


/** Contenu affichable d'un jeu : minimaps et unités (agents, champions) avec leurs icônes servies par le site */
export type BoardUnit = { id: string; name: string; role: string; icon: string; abilities: { slot: string; name: string; icon: string }[] };
export type BoardContent = { game: BoardGame; maps: { name: string; icon: string }[]; units: BoardUnit[] };
