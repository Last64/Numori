import { badRequest, managerWorkspace, unauthorized } from "@/lib/auth";
import { createOffer, myOffers, myRequests, openOffers } from "@/lib/scrims";
import { isoDate, readJson, str } from "@/lib/validate";

/** La bourse aux scrims vue par ce club : créneaux des autres, ses propres créneaux, ses demandes */
export async function GET() {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return Response.json({ open: openOffers(ws), mine: myOffers(ws), requests: myRequests(ws) });
}

/** Publier un créneau : { team_id, start_at, minutes, level?, format?, notes?, contact? } */
export async function POST(req: Request) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const body = await readJson(req);
  const start = isoDate(body.start_at);
  if (!start || new Date(start).getTime() < Date.now()) return badRequest("Choisis une date à venir");
  if (new Date(start).getTime() > Date.now() + 60 * 86400e3) return badRequest("Pas plus de 60 jours à l'avance");
  const minutes = Math.min(360, Math.max(30, Math.round(Number(body.minutes)) || 120));
  const res = createOffer(ws, {
    team_id: Number(body.team_id),
    start_at: start,
    end_at: new Date(new Date(start).getTime() + minutes * 60_000).toISOString(),
    level: str(body.level)?.slice(0, 40) ?? null,
    format: str(body.format)?.slice(0, 30) ?? null,
    notes: str(body.notes)?.slice(0, 300) ?? null,
    contact: str(body.contact)?.slice(0, 80) ?? null,
  });
  return res.error !== undefined ? badRequest(res.error) : Response.json(res, { status: 201 });
}
