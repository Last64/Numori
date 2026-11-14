/** Adresse publique du site (PUBLIC_URL), pour les liens absolus : partage, robots.txt, sitemap */
export const SITE_URL = (process.env.PUBLIC_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Pages publiques, les seules à montrer aux moteurs de recherche */
export const PUBLIC_PATHS = ["/", "/fonctionnalites", "/bot-discord", "/faq", "/confidentialite", "/conditions", "/mentions-legales"];
