import { after } from "next/server";
import { badRequest, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { getGame } from "@/lib/games";
import { notifyStaff } from "@/lib/push";
import { cancelOffer, requestOffer } from "@/lib/scrims";
import { readJson, str } from "@/lib/validate";

const when = (iso: string) => new Date(iso).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

/** Proposer une de ses équipes sur le créneau d'un autre club : { team_id, message?, contact? } */
export async function POST(req: Request, ctx: RouteContext<"/api/scrims/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const body = await readJson(req);
  const res = requestOffer(ws, Number((await ctx.params).id), {
    team_id: Number(body.team_id),
    message: str(body.message)?.slice(0, 300) ?? null,
    contact: str(body.contact)?.slice(0, 80) ?? null,
  });
  if (res.error !== undefined) return badRequest(res.error);
  // le club qui a publié le créneau est prévenu sur ses appareils
  after(() =>
    notifyStaff(res.offer.workspace_id, {
      title: "Scrim : une équipe se propose",
      body: `${res.team.name} (${getGame(res.offer.game).name}) pour ${when(res.offer.start_at)}`,
      url: "/scrims",
      tag: `scrim-${res.offer.id}`,
    }).catch(() => {}),
  );
  return Response.json({ ok: true }, { status: 201 });
}

/** Retirer un créneau encore ouvert */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/scrims/[id]">) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return cancelOffer(ws, Number((await ctx.params).id)) ? Response.json({ ok: true }) : notFound("Créneau introuvable ou déjà pris");
}
