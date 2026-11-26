import { bumpSessions } from "@/lib/accounts";
import { getSession, startSession, unauthorized } from "@/lib/auth";

/** Se déconnecter de tous les autres appareils : les autres sessions cessent de marcher, celle-ci est renouvelée */
export async function POST() {
  const session = await getSession();
  if (session?.kind !== "user") return unauthorized();
  bumpSessions(session.user.id);
  await startSession(session.user.id, { login: false });
  return Response.json({ ok: true });
}
