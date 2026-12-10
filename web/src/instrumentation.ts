import type { Instrumentation } from "next";

/**
 * Requêtes malformées envoyées par des robots qui sondent le site (en-têtes internes de Next.js trafiqués) :
 * Next.js les refuse déjà, ce ne sont pas des bugs du site, on ne les met pas dans le journal.
 */
const PROBES = ["The router state header was sent but could not be parsed"];

/** Erreurs du serveur (pages, routes d'API) : enregistrées dans le journal de la page /admin */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const message = err instanceof Error ? err.message : String(err);
  if (PROBES.some((p) => message.includes(p))) return;
  const { logError } = await import("./lib/errors");
  logError({
    kind: "server",
    path: request.path,
    message,
    digest: typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : null,
    detail: `${request.method} · ${context.routeType} · ${context.routePath}`,
  });
};
