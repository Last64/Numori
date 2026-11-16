import { endPlayerSession } from "@/lib/playerSpace";

/** Déconnexion de l'espace joueur (les liens perso continuent de marcher) */
export async function POST() {
  await endPlayerSession();
  return Response.json({ ok: true });
}
