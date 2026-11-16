import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/siteUrl";

/**
 * Les pages publiques peuvent être indexées.
 * L'espace manager et les liens perso des joueurs ne doivent jamais l'être.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/login", "/planning", "/dispos", "/stats", "/strats", "/adversaires", "/scrims", "/equipes", "/matchs/", "/mes-dispos", "/support", "/tournois", "/t/", "/acces", "/invitation/", "/equipe/", "/joueur", "/app", "/pwa-icon/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
