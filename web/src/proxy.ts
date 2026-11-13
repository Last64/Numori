import { NextResponse, type NextRequest } from "next/server";

/**
 * Avant chaque appel à l'API :
 * - une action (POST, PATCH, PUT, DELETE) venue d'un navigateur doit venir de numori.fr lui-même :
 *   un autre site ne peut pas agir avec la session de quelqu'un (attaque CSRF) ;
 * - un nombre d'appels limité par adresse IP, contre les abus.
 * Le bot Discord (clé API) n'est pas concerné par la vérification d'origine.
 */
const WINDOW_MS = 60_000;
const MAX_WRITES = 120;
const MAX_READS = 600;
const hits = new Map<string, { n: number; until: number }>();

function tooMany(key: string, max: number) {
  const now = Date.now();
  const e = hits.get(key);
  if (!e || e.until < now) {
    hits.set(key, { n: 1, until: now + WINDOW_MS });
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
    return false;
  }
  e.n++;
  return e.n > max;
}

export function proxy(req: NextRequest) {
  const write = !["GET", "HEAD", "OPTIONS"].includes(req.method);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (tooMany(`${write ? "w" : "r"}:${ip}`, write ? MAX_WRITES : MAX_READS)) {
    return NextResponse.json({ error: "Trop de requêtes, réessaie dans une minute." }, { status: 429, headers: { "Retry-After": "60" } });
  }
  if (write && !req.headers.get("authorization")) {
    const origin = req.headers.get("origin");
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    if (origin) {
      let ok = false;
      try {
        ok = new URL(origin).host === host;
      } catch {}
      if (!ok) return NextResponse.json({ error: "Requête refusée" }, { status: 403 });
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/api/:path*",
};
