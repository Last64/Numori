"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/reportError";

/**
 * Dernier recours : le cadre même du site (layout racine) a planté. Cette page remplace tout le document,
 * sans les styles ni les polices du site : tout est écrit ici, en clair, pour qu'elle s'affiche quoi qu'il arrive.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const e = error as { message?: string; digest?: string } | null;
    reportError(e?.message || String(error), { digest: e?.digest, source: "site" });
  }, [error]);

  const button = { padding: "10px 16px", borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: "pointer", textDecoration: "none" } as const;
  return (
    <html lang="fr">
      <body style={{ margin: 0, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0d1120", color: "#e6e8ef", fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif" }}>
        <title>Numori</title>
        <main style={{ maxWidth: 520, padding: 24 }}>
          <div style={{ fontWeight: 900, letterSpacing: 1, fontSize: 18 }}>NUMORI</div>
          <h1 style={{ fontSize: 28, margin: "24px 0 12px" }}>Le site n&apos;a pas pu s&apos;afficher</h1>
          <p style={{ color: "#9aa1b5", lineHeight: 1.5, margin: 0 }}>
            L&apos;erreur a été signalée. Réessaie dans un instant ; si ça continue, recharge la page ou reviens plus tard.
          </p>
          <div style={{ display: "flex", gap: 12, marginTop: 24, flexWrap: "wrap" }}>
            <button type="button" onClick={() => retry()} style={{ ...button, background: "#5b6ee1", color: "#fff", border: "none" }}>
              Réessayer
            </button>
            {/* un vrai rechargement, pas une navigation Next : repart de zéro si la mémoire de la page est en cause */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ ...button, color: "#e6e8ef", border: "1px solid #2a3150" }}>
              Recharger le site
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
