import { adminSession, hidden } from "@/lib/admin";
import { getWorkspace } from "@/lib/accounts";
import { setSupportWorkspace } from "@/lib/auth";
import { logUsage } from "@/lib/usage";
import { readJson } from "@/lib/validate";

/** Mode support : l'éditeur du site ouvre l'espace d'un club (2 heures), ou le referme */
export async function POST(req: Request) {
  const s = await adminSession();
  if (!s) return hidden();
  const ws = Number((await readJson(req)).ws);
  const club = Number.isInteger(ws) ? getWorkspace(ws) : null;
  if (!club) return Response.json({ error: "Club introuvable" }, { status: 400 });
  await setSupportWorkspace(ws);
  logUsage({ ws, actor: "admin", actorId: s.user.id, action: "support", detail: "Entrée en mode support" });
  return Response.json({ ok: true });
}

export async function DELETE() {
  const s = await adminSession();
  if (!s) return hidden();
  if (s.support) logUsage({ ws: s.user.workspace_id, actor: "admin", actorId: s.user.id, action: "support", detail: "Sortie du mode support" });
  await setSupportWorkspace(null);
  return Response.json({ ok: true });
}
