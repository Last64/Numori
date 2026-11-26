import type { NextRequest } from "next/server";
import { getSession, verifyPlayerToken } from "@/lib/auth";
import { playerDiscordId, playerProfiles } from "@/lib/playerSpace";
import { logUsage, playerWorkspace, TRACKED_PAGES } from "@/lib/usage";
import { readJson } from "@/lib/validate";

/**
 * Une page ouverte (envoyé par le navigateur, une fois par page et par session) : pour le suivi d'usage de la page /admin.
 * Rien n'est enregistré pour un visiteur qui n'est ni connecté ni joueur.
 */
export async function POST(req: NextRequest) {
  const body = await readJson(req);
  const page = typeof body.page === "string" ? body.page : "";
  if (!(TRACKED_PAGES as readonly string[]).includes(page)) return new Response(null, { status: 204 });

  if (page === "page-joueur") {
    const id = verifyPlayerToken(typeof body.t === "string" ? body.t : null);
    if (id) logUsage({ ws: playerWorkspace(id), actor: "player", actorId: id, action: "visit", detail: page });
  } else if (page === "espace-joueur") {
    const discordId = await playerDiscordId();
    const profile = discordId ? playerProfiles(discordId)[0] : null;
    if (profile) logUsage({ ws: playerWorkspace(profile.id), actor: "player", actorId: profile.id, action: "visit", detail: page });
  } else {
    const s = await getSession();
    if (s) {
      logUsage(
        s.kind === "user"
          ? { ws: s.user.workspace_id, actor: s.support ? "admin" : "staff", actorId: s.user.id, action: "visit", detail: page }
          : { ws: 1, actor: "site", action: "visit", detail: page },
      );
    }
  }
  return new Response(null, { status: 204 });
}
