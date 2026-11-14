import { connection } from "next/server";
import { managerWorkspace, unauthorized } from "@/lib/auth";
import { onboardingProgress } from "@/lib/onboarding";

/** Où en est l'espace dans sa mise en route (liste « Pour bien démarrer ») */
export async function GET() {
  await connection();
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return Response.json(onboardingProgress(ws));
}
