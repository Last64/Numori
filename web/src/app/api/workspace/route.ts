import { cookies } from "next/headers";
import { getWorkspace } from "@/lib/accounts";
import { SESSION_COOKIE, badRequest, getSession, inSupport, isOwner, supportForbidden, unauthorized } from "@/lib/auth";
import { readJson } from "@/lib/validate";
import { deleteWorkspace, exportWorkspace } from "@/lib/workspaceData";

const forbidden = () => Response.json({ error: "Réservé au propriétaire" }, { status: 403 });
const wsOf = (s: NonNullable<Awaited<ReturnType<typeof getSession>>>) => (s.kind === "user" ? s.user.workspace_id : 1);

/** Exporter toutes les données de l'espace (fichier JSON) */
export async function GET() {
  const session = await getSession();
  if (!session) return unauthorized();
  if (inSupport(session)) return supportForbidden();
  if (!isOwner(session)) return forbidden();
  const data = exportWorkspace(wsOf(session));
  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="numori-export-${day}.json"` },
  });
}

/** Supprimer définitivement l'espace : { confirm: "<nom du club>" } */
export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session) return unauthorized();
  if (inSupport(session)) return supportForbidden();
  if (!isOwner(session)) return forbidden();
  const ws = wsOf(session);
  const name = getWorkspace(ws)?.name ?? "";
  const body = await readJson(req);
  if (typeof body.confirm !== "string" || body.confirm.trim() !== name) return badRequest("Recopie exactement le nom du club pour confirmer");
  deleteWorkspace(ws);
  (await cookies()).delete(SESSION_COOKIE);
  return Response.json({ ok: true });
}
