import { headers } from "next/headers";

/**
 * Freine les essais de mot de passe en série : au plus `max` échecs par adresse IP sur `windowMs`.
 * En mémoire : remis à zéro au redémarrage du site, ce qui suffit pour un seul serveur.
 */
const hits = new Map<string, { count: number; until: number }>();

async function clientIp() {
  const h = await headers();
  // derrière Caddy, la vraie adresse arrive dans X-Forwarded-For (la première de la liste)
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local";
}

/** Nombre de secondes à attendre si la limite est atteinte, sinon 0 */
export async function blockedFor(scope: string, max = 10) {
  const key = `${scope}:${await clientIp()}`;
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.until < now) return 0;
  return entry.count >= max ? Math.ceil((entry.until - now) / 1000) : 0;
}

export async function recordFailure(scope: string, windowMs = 15 * 60_000) {
  const key = `${scope}:${await clientIp()}`;
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.until < now) hits.set(key, { count: 1, until: now + windowMs });
  else entry.count++;
  if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
}

export function tooMany(seconds: number) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return Response.json(
    { error: `Trop d'essais. Réessaie dans ${minutes} minute${minutes > 1 ? "s" : ""}.` },
    { status: 429, headers: { "Retry-After": String(seconds) } },
  );
}
