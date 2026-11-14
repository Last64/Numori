import { managerWorkspace, unauthorized } from "@/lib/auth";
import { listOpponents } from "@/lib/opponents";

/** Les adversaires du club, avec leur bilan */
export async function GET() {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return Response.json(listOpponents(ws));
}
