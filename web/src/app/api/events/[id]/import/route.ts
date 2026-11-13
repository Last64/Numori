import { managerWorkspace, unauthorized } from "@/lib/auth";
import { ImportError, importValorantStats, lastImportAttempt, valorantImportConfigured } from "@/lib/importers/valorant";

/** État de l'import des stats : configuré ? dernière tentative automatique ? */
export async function GET(_req: Request, ctx: RouteContext<"/api/events/[id]/import">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const id = Number((await ctx.params).id);
  return Response.json({ configured: valorantImportConfigured(), lastAttempt: lastImportAttempt(id) });
}

/** Lance l'import des stats Valorant de cet événement (remplace les maps du compte-rendu) */
export async function POST(_req: Request, ctx: RouteContext<"/api/events/[id]/import">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const id = Number((await ctx.params).id);
  try {
    const { result, matches } = await importValorantStats(id);
    return Response.json({ result, matches });
  } catch (err) {
    if (err instanceof ImportError) {
      const status = err.code === "api" ? 502 : err.code === "not_configured" ? 503 : 400;
      return Response.json({ error: err.message, code: err.code }, { status });
    }
    throw err;
  }
}
