import { logError } from "@/lib/errors";
import { readJson } from "@/lib/validate";

/** Une erreur survenue dans le navigateur (ErrorReporter, pages d'erreur) : enregistrée pour la page /admin */
export async function POST(req: Request) {
  const body = await readJson(req);
  if (typeof body.message !== "string" || !body.message.trim()) return new Response(null, { status: 204 });
  logError({
    kind: "page",
    path: typeof body.path === "string" ? body.path : null,
    message: body.message,
    digest: typeof body.digest === "string" ? body.digest : null,
    detail: typeof body.source === "string" ? body.source.slice(0, 120) : null,
  });
  return new Response(null, { status: 204 });
}
