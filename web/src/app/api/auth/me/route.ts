import type { NextRequest } from "next/server";
import { getSession, unauthorized } from "@/lib/auth";
import { getWorkspace } from "@/lib/accounts";
import { isSiteAdmin } from "@/lib/usage";

/**
 * Qui est connecté : un compte (nom, rôle) ou l'accès de secours.
 * Avec ?optional=1 (pages publiques), répond { name: null } au lieu d'une erreur quand personne n'est connecté.
 */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return req.nextUrl.searchParams.has("optional") ? Response.json({ name: null }) : unauthorized();
  return Response.json(
    session.kind === "user"
      ? {
          name: session.user.name,
          role: session.user.role,
          admin: isSiteAdmin(session),
          // mode support : le club ouvert par l’éditeur du site
          support: session.support ? (getWorkspace(session.user.workspace_id)?.name ?? "un club") : null,
        }
      : { name: "Accès de secours", role: "owner", admin: false },
  );
}
