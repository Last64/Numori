import { bumpSessions, createUser, disableTotp, getInviteByToken, getUserByEmail, hashPassword, markInviteUsed, passwordProblem, ROLE_LABEL, setPassword } from "@/lib/accounts";
import { badRequest, startSession } from "@/lib/auth";
import { providerConfigured } from "@/lib/oauth";
import { readJson, str } from "@/lib/validate";

/** Ce que montre la page d'invitation : l'adresse invitée, le rôle, et si le compte existe déjà (nouveau mot de passe) */
export async function GET(_req: Request, ctx: RouteContext<"/api/invitations/[token]">) {
  const invite = getInviteByToken((await ctx.params).token);
  if (!invite) return Response.json({ error: "Invitation expirée ou déjà utilisée" }, { status: 404 });
  return Response.json({
    email: invite.email,
    role: ROLE_LABEL[invite.role],
    existing: !!getUserByEmail(invite.email),
    google: providerConfigured("google"),
    discord: providerConfigured("discord"),
  });
}

/** Accepter avec un mot de passe : crée le compte, ou remplace le mot de passe d'un compte existant */
export async function POST(req: Request, ctx: RouteContext<"/api/invitations/[token]">) {
  const invite = getInviteByToken((await ctx.params).token);
  if (!invite) return Response.json({ error: "Invitation expirée ou déjà utilisée" }, { status: 404 });
  const body = await readJson(req);
  const problem = passwordProblem(body.password);
  if (problem) return badRequest(problem);
  let user = getUserByEmail(invite.email);
  // mot de passe réinitialisé : les autres appareils sont déconnectés, et la double authentification est retirée
  // (c'est le moyen de récupérer un compte quand on a perdu le téléphone : à réactiver ensuite sur la page Accès)
  if (user) {
    setPassword(user.id, hashPassword(body.password as string));
    disableTotp(user.id);
    bumpSessions(user.id);
  } else {
    const name = str(body.name);
    if (!name) return badRequest("Indique ton nom ou ton pseudo");
    user = createUser({ workspace_id: invite.workspace_id, email: invite.email, name, role: invite.role, password_hash: hashPassword(body.password as string) });
  }
  markInviteUsed(invite.id);
  await startSession(user.id);
  return Response.json({ ok: true });
}
