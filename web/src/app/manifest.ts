import type { MetadataRoute } from "next";

/** Appli installable sur téléphone et ordinateur (écran d'accueil, sans store) */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Numori",
    short_name: "Numori",
    description: "Planning, dispos et convocations des équipes esport",
    lang: "fr",
    // /app ouvre la page du joueur s'il a déjà ouvert son lien perso, sinon le planning du staff
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#0d1120",
    theme_color: "#0d1120",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
