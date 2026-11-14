import type { NextRequest } from "next/server";
import { badRequest, managerWorkspace, notFound, unauthorized } from "@/lib/auth";
import { deleteOpponentFile, getOpponent, saveOpponentFile } from "@/lib/opponents";
import { readJson, str } from "@/lib/validate";

/** La fiche d'un adversaire : ?nom=Team%20Liquid */
export async function GET(req: NextRequest) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const o = getOpponent(ws, req.nextUrl.searchParams.get("nom") ?? "");
  return o ? Response.json(o) : notFound("Adversaire introuvable");
}

/** Créer ou modifier la fiche : { name, notes, players: string[], link } */
export async function PUT(req: Request) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  const body = await readJson(req);
  const name = str(body.name)?.slice(0, 60);
  if (!name) return badRequest("Le nom de l'adversaire est obligatoire");
  const players = Array.isArray(body.players)
    ? [...new Set(body.players.map((p) => str(p)?.slice(0, 40)).filter((p): p is string => !!p))].slice(0, 15)
    : [];
  const link = str(body.link);
  if (link && !/^https?:\/\/\S+$/i.test(link)) return badRequest("Le lien doit commencer par https://");
  saveOpponentFile(ws, { name, notes: (typeof body.notes === "string" ? body.notes : "").slice(0, 5000), players, link: link?.slice(0, 300) ?? null });
  return Response.json(getOpponent(ws, name));
}

/** Supprimer la fiche (les événements contre cet adversaire restent) */
export async function DELETE(req: NextRequest) {
  const ws = await managerWorkspace();
  if (!ws) return unauthorized();
  return deleteOpponentFile(ws, req.nextUrl.searchParams.get("nom") ?? "") ? Response.json({ ok: true }) : notFound("Pas de fiche pour cet adversaire");
}
