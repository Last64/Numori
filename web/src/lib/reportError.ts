/**
 * Envoie une erreur du navigateur au journal du site (/api/errors), 5 au plus par page ouverte.
 * Silencieux : un échec d'envoi n'a aucun effet.
 */
let sent = 0;

export function reportError(message: string, extra: { digest?: string; source?: string } = {}) {
  if (typeof window === "undefined" || sent >= 5 || !message) return;
  sent++;
  fetch("/api/errors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: message.slice(0, 500), path: window.location.pathname, ...extra }),
    keepalive: true,
  }).catch(() => {});
}
