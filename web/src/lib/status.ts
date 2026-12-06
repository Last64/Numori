import { readState } from "./appState";
import { db } from "./db";

/**
 * Journal de statut des services. Sources publiques vérifiées :
 * - pages Statuspage (Discord, FACEIT, Epic Games) : /api/v2/status.json
 * - Riot (Valorant, LoL) : incidents et maintenances par région sur riotcdn
 * - Steam n'a pas de page de statut officielle : on vérifie seulement que son API répond
 */

/** info : annonce sans impact déclaré (Riot classe ainsi les mises à jour et certains avis) */
export type ServiceState = "ok" | "info" | "degraded" | "maintenance" | "down" | "unknown";
export type ServiceStatus = { id: string; name: string; group: "Club" | "Jeux" | "Plateformes"; state: ServiceState; detail: string; url?: string };

// régions Riot suivies : à adapter (Valorant : eu, na, ap… ; LoL : euw1, eun1, na1…)
const RIOT = { valorant: "eu", lol: "euw1" };

const TIMEOUT_MS = 6000;
const CACHE_MS = 60_000;
let cache: { at: number; services: ServiceStatus[] } | null = null;

async function getJson(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Accept: "application/json" }, cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function statuspage(id: string, name: string, group: ServiceStatus["group"], base: string): Promise<ServiceStatus> {
  try {
    const j = (await getJson(`${base}/api/v2/status.json`)) as { status?: { indicator?: string; description?: string } };
    const ind = j.status?.indicator;
    const state: ServiceState = ind === "none" ? "ok" : ind === "minor" ? "degraded" : ind === "maintenance" ? "maintenance" : ind ? "down" : "unknown";
    return { id, name, group, state, detail: j.status?.description ?? "—", url: base };
  } catch (err) {
    return { id, name, group, state: "unknown", detail: `Page de statut injoignable (${(err as Error).message})`, url: base };
  }
}

type RiotEntry = { incident_severity?: string; titles?: { locale: string; content: string }[] };
async function riot(id: string, name: string, game: "valorant" | "lol", region: string): Promise<ServiceStatus> {
  const url = `https://${game}.secure.dyn.riotcdn.net/channels/public/x/status/${region}.json`;
  try {
    const j = (await getJson(url)) as { name?: string; incidents?: RiotEntry[]; maintenances?: RiotEntry[] };
    const title = (e?: RiotEntry) => e?.titles?.find((t) => t.locale === "fr_FR")?.content ?? e?.titles?.find((t) => t.locale === "en_US")?.content;
    const incidents = j.incidents ?? [];
    const maint = j.maintenances ?? [];
    const zone = j.name ?? region;
    if (incidents.length) {
      // gravités Riot : info < warning < critical ; on montre la plus grave
      const rank = (i: RiotEntry) => (i.incident_severity === "critical" ? 2 : i.incident_severity === "warning" ? 1 : 0);
      const worst = incidents.reduce((a, b) => (rank(b) > rank(a) ? b : a));
      const state: ServiceState = rank(worst) === 2 ? "down" : rank(worst) === 1 ? "degraded" : "info";
      const more = incidents.length > 1 ? ` (+${incidents.length - 1})` : "";
      return { id, name, group: "Jeux", state, detail: `${zone} : ${title(worst) ?? "incident"}${more}` };
    }
    if (maint.length) return { id, name, group: "Jeux", state: "maintenance", detail: `${zone} : ${title(maint[0]) ?? "maintenance"}` };
    return { id, name, group: "Jeux", state: "ok", detail: `${zone} : aucun incident signalé` };
  } catch (err) {
    return { id, name, group: "Jeux", state: "unknown", detail: `Statut Riot injoignable (${(err as Error).message})` };
  }
}

async function steam(): Promise<ServiceStatus> {
  try {
    await getJson("https://api.steampowered.com/ISteamWebAPIUtil/GetServerInfo/v1/");
    return { id: "steam", name: "Steam (CS2)", group: "Jeux", state: "ok", detail: "L'API Steam répond (pas de statut officiel des serveurs de jeu)" };
  } catch (err) {
    return { id: "steam", name: "Steam (CS2)", group: "Jeux", state: "down", detail: `L'API Steam ne répond pas (${(err as Error).message})` };
  }
}

/** API HenrikDev (import des stats Valorant) : configurée ? clé acceptée ? */
async function henrikdev(): Promise<ServiceStatus> {
  const base = { id: "henrikdev", name: "API stats Valorant (HenrikDev)", group: "Plateformes" as const, url: "https://docs.henrikdev.xyz" };
  if (!process.env.HENRIK_API_KEY) return { ...base, state: "unknown", detail: "Non configurée : ajoute HENRIK_API_KEY dans web/.env.local" };
  try {
    const url = `${(process.env.HENRIK_API_URL ?? "https://api.henrikdev.xyz").replace(/\/$/, "")}/valorant/v1/version/${process.env.VALORANT_REGION ?? "eu"}`;
    const res = await fetch(url, { headers: { Authorization: process.env.HENRIK_API_KEY }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
    if (res.ok) return { ...base, state: "ok", detail: `Clé acceptée · ${res.headers.get("x-ratelimit-remaining") ?? "?"} requêtes restantes dans la fenêtre` };
    if (res.status === 401 || res.status === 403) return { ...base, state: "down", detail: "Clé refusée : vérifie HENRIK_API_KEY" };
    if (res.status === 429) return { ...base, state: "degraded", detail: "Limite de requêtes atteinte pour le moment" };
    return { ...base, state: "degraded", detail: `Réponse ${res.status}` };
  } catch (err) {
    return { ...base, state: "down", detail: `Injoignable (${(err as Error).message})` };
  }
}

/** Lecture IA des scoreboards : on vérifie seulement la configuration (un appel test serait facturé) */
function scoreboardAi(): ServiceStatus {
  const base = { id: "ai", name: "Lecture des captures (Anthropic)", group: "Plateformes" as const, url: "https://status.anthropic.com" };
  return process.env.ANTHROPIC_API_KEY
    ? { ...base, state: "ok", detail: "Clé configurée" }
    : { ...base, state: "unknown", detail: "Désactivée : ajoute ANTHROPIC_API_KEY au fichier .env du serveur" };
}

/** Le site, le bot et les webhooks du club */
function clubServices(ws: number): ServiceStatus[] {
  const out: ServiceStatus[] = [];
  try {
    db().prepare("SELECT 1").get();
    out.push({ id: "db", name: "Base de données", group: "Club", state: "ok", detail: "Lecture et écriture OK" });
  } catch (err) {
    out.push({ id: "db", name: "Base de données", group: "Club", state: "down", detail: (err as Error).message });
  }
  // le bot interroge le site toutes les minutes pour les rappels
  const seen = readState("bot_last_seen");
  const ago = seen ? Math.round((Date.now() - new Date(seen).getTime()) / 60_000) : null;
  out.push({
    id: "bot",
    name: "Bot Discord du club",
    group: "Club",
    state: ago === null ? "unknown" : ago <= 3 ? "ok" : "down",
    detail: ago === null ? "Le bot n'a encore jamais contacté le site" : ago <= 1 ? "Vu il y a moins d'une minute" : `Dernier passage il y a ${ago} min`,
  });
  const { total, hooks, channels } = db()
    .prepare("SELECT count(*) AS total, count(discord_webhook) AS hooks, count(discord_channel_id) AS channels FROM teams WHERE workspace_id = ?")
    .get(ws) as { total: number; hooks: number; channels: number };
  // sans salon, le bot n'a nulle part où poster les rappels de l'équipe
  out.push({
    id: "channels",
    name: "Salons des rappels",
    group: "Club",
    state: total === 0 ? "unknown" : channels === total ? "ok" : "down",
    detail:
      channels === total
        ? `${channels}/${total} équipe${total > 1 ? "s" : ""} avec un salon`
        : `${total - channels} équipe${total - channels > 1 ? "s" : ""} sans salon : pas de rappel. À choisir sur la page Équipes, partie Discord.`,
  });
  out.push({
    id: "webhooks",
    name: "Webhooks des équipes",
    group: "Club",
    state: total === 0 ? "unknown" : hooks === total ? "ok" : "degraded",
    detail: `${hooks}/${total} équipe${total > 1 ? "s" : ""} avec un webhook (annonces et appels sub)`,
  });
  return out;
}

export async function serviceStatus(ws: number, force = false): Promise<{ checkedAt: string; services: ServiceStatus[] }> {
  if (!force && cache && Date.now() - cache.at < CACHE_MS) return { checkedAt: new Date(cache.at).toISOString(), services: [...clubServices(ws), ...cache.services] };
  const external = await Promise.all([
    riot("valorant", "Valorant", "valorant", RIOT.valorant),
    riot("lol", "League of Legends", "lol", RIOT.lol),
    steam(),
    statuspage("epic", "Epic Games (Rocket League)", "Jeux", "https://status.epicgames.com"),
    statuspage("discord", "Discord", "Plateformes", "https://discordstatus.com"),
    statuspage("faceit", "FACEIT", "Plateformes", "https://www.faceitstatus.com"),
    henrikdev(),
  ]);
  external.push(scoreboardAi());
  cache = { at: Date.now(), services: external };
  return { checkedAt: new Date(cache.at).toISOString(), services: [...clubServices(ws), ...external] };
}
