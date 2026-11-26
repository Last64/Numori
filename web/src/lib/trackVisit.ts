/**
 * Signale une page ouverte au suivi d'usage (/api/usage), une seule fois par page et par session du navigateur.
 * Silencieux : une erreur réseau n'a aucun effet sur la page.
 */
const sent = new Set<string>();

export function trackVisit(page: string, token?: string) {
  if (typeof window === "undefined" || sent.has(page)) return;
  sent.add(page);
  fetch("/api/usage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(token ? { page, t: token } : { page }),
    keepalive: true,
  }).catch(() => {});
}
