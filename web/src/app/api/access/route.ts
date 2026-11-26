import type { NextRequest } from "next/server";
import {
  countOwners,
  createInvite,
  getWorkspace,
  getUser,
  getUserByEmail,
  isRole,
  listInvites,
  listUsers,
  normEmail,
  removeUser,
  renameWorkspace,
  revokeInvite,
  setRole,
  toPublic,
} from "@/lib/accounts";
import { badRequest, getSession, inSupport, isOwner, supportForbidden, unauthorized, type Session } from "@/lib/auth";
import { readJson, str } from "@/lib/validate";

/** Espace de la session (l'accès de secours ouvre l'espace d'origine) */
const wsOf = (s: Session) => (s.kind === "user" ? s.user.workspace_id : 1);

/** Qui a accès à l'espace du club. Le staff voit la liste, seul le propriétaire la modifie. */
export async function GET() {
  const session = await getSession();
  if (!session) return unauthorized();
  const ws = wsOf(session);
  const owner = isOwner(session);
  return Response.json({
    me: session.kind === "user" ? toPublic(session.user) : null,
    owner,
    workspace: getWorkspace(ws),
    members: listUsers(ws).map(toPublic),
    invites: owner ? listInvites(ws) : [],
  });
}

const forbidden = () => Response.json({ error: "Réservé au propriétaire" }, { status: 403 });

/** Inviter (ou réinviter pour choisir un nouveau mot de passe) : { email, role } */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return unauthorized();
  if (inSupport(session)) return supportForbidden();
  if (!isOwner(session)) return forbidden();
  const body = await readJson(req);
  const email = normEmail(body.email);
  if (!email) return badRequest("Adresse e-mail invalide");
  const ws = wsOf(session);
  const existing = getUserByEmail(email);
  // un compte n'appartient qu'à un espace
  if (existing && existing.workspace_id !== ws) return badRequest("Cette adresse a déjà un compte Numori dans un autre club");
  const role = existing ? existing.role : isRole(body.role) ? body.role : "staff";
  const by = session.kind === "user" ? session.user.name : "Accès de secours";
  return Response.json(createInvite(ws, email, role, by), { status: 201 });
}

/** Changer le rôle d'un membre : { userId, role } ; ou renommer le club : { workspaceName } */
export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session) return unauthorized();
  if (inSupport(session)) return supportForbidden();
  if (!isOwner(session)) return forbidden();
  const ws = wsOf(session);
  const body = await readJson(req);
  if ("workspaceName" in body) {
    const name = str(body.workspaceName);
    if (!name) return badRequest("Le nom du club est obligatoire");
    renameWorkspace(ws, name);
    return Response.json({ ok: true });
  }
  const user = getUser(Number(body.userId));
  if (!user || user.workspace_id !== ws || !isRole(body.role)) return badRequest("Membre ou rôle invalide");
  if (user.role === "owner" && body.role !== "owner" && countOwners(ws) <= 1) return badRequest("Il faut garder au moins un propriétaire");
  setRole(user.id, body.role);
  return Response.json({ ok: true });
}

/** Retirer un membre (?user=<id>) ou annuler une invitation (?invite=<id>) */
export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return unauthorized();
  if (inSupport(session)) return supportForbidden();
  if (!isOwner(session)) return forbidden();
  const ws = wsOf(session);
  const sp = req.nextUrl.searchParams;
  if (sp.get("invite")) {
    revokeInvite(Number(sp.get("invite")), ws);
    return Response.json({ ok: true });
  }
  const user = getUser(Number(sp.get("user")));
  if (!user || user.workspace_id !== ws) return badRequest("Membre introuvable");
  if (user.role === "owner" && countOwners(ws) <= 1) return badRequest("Il faut garder au moins un propriétaire");
  if (session.kind === "user" && session.user.id === user.id) return badRequest("Tu ne peux pas retirer ton propre accès");
  removeUser(user.id);
  return Response.json({ ok: true });
}
