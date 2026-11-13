import { connection } from "next/server";
import { providerConfigured } from "@/lib/oauth";

/** Moyens de connexion disponibles, pour la page de connexion (rien de secret) */
export async function GET() {
  // lu à chaque demande : sinon la réponse serait figée au moment de la construction, sans les clés du serveur
  await connection();
  return Response.json({
    google: providerConfigured("google"),
    discord: providerConfigured("discord"),
    sitePassword: !!process.env.MANAGER_PASSWORD,
  });
}
