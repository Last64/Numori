import { getSession, unauthorized } from "@/lib/auth";

/** Qui est connecté : un compte (nom, rôle) ou l'accès de secours */
export async function GET() {
  const session = await getSession();
  if (!session) return unauthorized();
  return Response.json(session.kind === "user" ? { name: session.user.name, role: session.user.role } : { name: "Accès de secours", role: "owner" });
}
