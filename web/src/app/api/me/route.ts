import { after, type NextRequest } from "next/server";
import { unauthorized, verifyPlayerToken } from "@/lib/auth";
import { db } from "@/lib/db";
import { notifyStaff } from "@/lib/push";
import { getPlayer } from "@/lib/slots";

/**
 * Un joueur efface lui-même ses données depuis son lien perso (?t=…) : son profil, ses réponses,
 * ses créneaux, ses stats et ses notifications partent avec lui. Le staff est prévenu.
 */
export async function DELETE(req: NextRequest) {
  const id = verifyPlayerToken(req.nextUrl.searchParams.get("t"));
  const player = id ? getPlayer(id, null) : null;
  if (!player) return unauthorized();
  const team = db().prepare("SELECT name, workspace_id FROM teams WHERE id = ?").get(player.team_id) as { name: string; workspace_id: number } | undefined;
  db().prepare("DELETE FROM players WHERE id = ?").run(player.id);
  if (team) {
    after(() =>
      notifyStaff(team.workspace_id, {
        title: `${player.name} a effacé ses données`,
        body: `Le joueur a quitté ${team.name} depuis sa page perso.`,
        url: "/equipes",
        tag: `player-erased-${player.id}`,
      }).catch((err) => console.error("Notification :", (err as Error).message)),
    );
  }
  return Response.json({ ok: true });
}
