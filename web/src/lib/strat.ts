/** Strat Hub d'un match ou d'un scrim : outils tactiques, VODs horodatées et plan de jeu */

export type StratLink = { label: string; url: string };
export type VodMark = { url: string; /** secondes depuis le début de la vidéo */ at: number; note: string };
export type StratHub = {
  tools: StratLink[];
  vods: VodMark[];
  /** compos cibles (une par ligne : « Ascent : Jett, Sova, Omen, Killjoy, Skye ») */
  comps: string;
  bans: string;
  focus: string[];
};

export const EMPTY_STRAT: StratHub = { tools: [], vods: [], comps: "", bans: "", focus: [] };

/** Outils proposés en raccourci ; n'importe quel lien https reste accepté */
export const TOOL_PRESETS = [
  { label: "Valoplant", url: "https://valoplant.gg" },
  { label: "TacMaps", url: "https://tacmaps.io" },
  { label: "Excalidraw", url: "https://excalidraw.com" },
  { label: "Miro", url: "https://miro.com" },
];

const httpUrl = (v: unknown) => (typeof v === "string" && /^https?:\/\/\S+$/i.test(v.trim()) ? v.trim().slice(0, 500) : null);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function sanitizeStrat(raw: unknown): StratHub | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? v : []).filter((x): x is Record<string, unknown> => !!x && typeof x === "object");
  const tools = list(r.tools)
    .map((t) => ({ label: text(t.label, 40), url: httpUrl(t.url) }))
    .filter((t): t is StratLink => !!t.url)
    .map((t) => ({ ...t, label: t.label || new URL(t.url).hostname }))
    .slice(0, 20);
  const vods = list(r.vods)
    .map((v) => ({ url: httpUrl(v.url), at: Math.max(0, Math.min(86_400, Math.floor(Number(v.at)) || 0)), note: text(v.note, 200) }))
    .filter((v): v is VodMark => !!v.url)
    .slice(0, 50);
  const focus = (Array.isArray(r.focus) ? r.focus : []).map((f) => text(f, 120)).filter(Boolean).slice(0, 12);
  const hub = { tools, vods, comps: text(r.comps, 2000), bans: text(r.bans, 500), focus };
  const empty = !tools.length && !vods.length && !hub.comps && !hub.bans && !focus.length;
  return empty ? null : hub;
}

/** « 1:02:03 » ou « 12:34 » ou « 95 » → secondes */
export function parseTimestamp(s: string): number | null {
  const parts = s.trim().split(":").map((p) => Number(p));
  if (!parts.length || parts.length > 3 || parts.some((p) => !Number.isInteger(p) || p < 0)) return null;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

export function formatTimestamp(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Lien qui ouvre la vidéo au bon moment (YouTube et Twitch ; les autres liens restent tels quels) */
export function vodLink({ url, at }: VodMark) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    if (host === "youtube.com" || host === "youtu.be") u.searchParams.set("t", `${at}s`);
    else if (host === "twitch.tv") u.searchParams.set("t", `${Math.floor(at / 3600)}h${Math.floor((at % 3600) / 60)}m${at % 60}s`);
    else return url;
    return u.toString();
  } catch {
    return url;
  }
}
