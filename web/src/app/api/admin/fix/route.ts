import { FIXES, adminSession, applyFix, hidden, type Fix } from "@/lib/admin";
import { readJson } from "@/lib/validate";

/** Corrections rapides depuis la fiche d'un club : nouveau lien d'équipe, salon Discord délié, joueur ou compte staff retiré */
export async function POST(req: Request) {
  const s = await adminSession();
  if (!s) return hidden();
  const body = await readJson(req);
  const id = Number(body.id);
  if (!(FIXES as readonly unknown[]).includes(body.action) || !Number.isInteger(id)) return Response.json({ error: "Correction inconnue" }, { status: 400 });
  const error = applyFix(s.user.id, body.action as Fix, id);
  return error ? Response.json({ error }, { status: 400 }) : Response.json({ ok: true });
}
