import type { Instrumentation } from "next";

/** Erreurs du serveur (pages, routes d'API) : enregistrées dans le journal de la page /admin */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logError } = await import("./lib/errors");
  logError({
    kind: "server",
    path: request.path,
    message: err instanceof Error ? err.message : String(err),
    digest: typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : null,
    detail: `${request.method} · ${context.routeType} · ${context.routePath}`,
  });
};
