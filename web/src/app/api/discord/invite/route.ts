import { managerWorkspace, unauthorized } from "@/lib/auth";

/** Lien pour ajouter le bot Numori à son serveur Discord (voir les salons, envoyer des messages et des embeds) */
export async function GET() {
  if (!(await managerWorkspace())) return unauthorized();
  const id = process.env.DISCORD_CLIENT_ID;
  if (!id) return Response.json({ url: null });
  const permissions = 1024 + 2048 + 16384;
  return Response.json({ url: `https://discord.com/oauth2/authorize?client_id=${id}&scope=bot&permissions=${permissions}` });
}
