import { badRequest, getSession, isOwner, unauthorized } from "@/lib/auth";
import { publicSettings, savePublicSettings, slugProblem } from "@/lib/clubPage";
import { readJson } from "@/lib/validate";

const forbidden = () => Response.json({ error: "Réservé au propriétaire" }, { status: 403 });

async function owner() {
  const session = await getSession();
  if (!session) return { error: unauthorized() } as const;
  if (!isOwner(session)) return { error: forbidden() } as const;
  return { ws: session.kind === "user" ? session.user.workspace_id : 1 } as const;
}

/** Réglages de la page publique du club */
export async function GET() {
  const o = await owner();
  if (o.error) return o.error;
  return Response.json(publicSettings(o.ws));
}

/** { enabled, slug, roster } : activer ou couper la page, choisir son adresse, montrer ou non les pseudos */
export async function PUT(req: Request) {
  const o = await owner();
  if (o.error) return o.error;
  const body = await readJson(req);
  if (body.enabled !== true) {
    savePublicSettings(o.ws, { slug: null, roster: false });
    return Response.json(publicSettings(o.ws));
  }
  const slug = typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
  const problem = slugProblem(slug, o.ws);
  if (problem) return badRequest(problem);
  savePublicSettings(o.ws, { slug, roster: body.roster === true });
  return Response.json(publicSettings(o.ws));
}
