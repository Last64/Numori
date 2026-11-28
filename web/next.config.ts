import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * Politique de sécurité du contenu : le navigateur n'exécute et ne charge que ce qui vient de numori.fr
 * (les images de jeux passent par nos propres routes /api/…/img). Sans nonce, car les pages sont en partie
 * pré-rendues (cacheComponents) ; 'unsafe-eval' seulement en développement.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  // NUMORI_LOCAL_HTTP=1 : copie de production testée sur le PC en http (sinon les scripts passent en https et échouent)
  ...(isDev || process.env.NUMORI_LOCAL_HTTP ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const nextConfig: NextConfig = {
  // build autonome (dossier .next/standalone) pour l'image Docker du serveur
  output: "standalone",
  cacheComponents: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "Content-Security-Policy", value: csp },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          // le navigateur ne revient plus jamais en http sur numori.fr (un an), même si on tape l'adresse sans https
          ...(isDev || process.env.NUMORI_LOCAL_HTTP ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
        ],
      },
    ];
  },
  // le badge de développement couvrait « Se déconnecter » en bas du menu de gauche
  devIndicators: { position: "bottom-right" },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
