import { after } from "next/server";
import { badRequest, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { notifyStaff } from "@/lib/push";
import { acceptRequest, declineRequest, withdrawRequest } from "@/lib/scrims";
import { readJson } from "@/lib/validate";

const when = (iso: string) => new Date(iso).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

/**
 * { action: "accept" | "decline" } : le club qui a publié le créneau répond à une demande.
 * { action: "withdraw" } : le club qui a demandé retire sa demande.
 */
export async function PATCH(req: Request, ctx: RouteContext<"/api/scrims/requests/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const id = Number((await ctx.params).id);
  const { action } = await readJson(req);
  if (action === "accept") {
    const res = acceptRequest(ws, id);
    if (res.error !== undefined) return badRequest(res.error);
    after(() =>
      notifyStaff(res.req.workspace_id, {
        title: "Scrim confirmé",
        body: `${res.guestTeam} contre ${res.hostTeam} (${res.hostClub}), ${when(res.offer.start_at)}. Il est au planning.`,
        url: "/planning",
        tag: `scrim-${res.offer.id}`,
      }).catch(() => {}),
    );
    return Response.json({ ok: true });
  }
  if (action === "decline") return declineRequest(ws, id) ? Response.json({ ok: true }) : notFound("Demande introuvable");
  if (action === "withdraw") return withdrawRequest(ws, id) ? Response.json({ ok: true }) : notFound("Demande introuvable");
  return badRequest("Action inconnue");
}
