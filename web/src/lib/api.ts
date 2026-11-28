"use client";

export async function api<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  if (res.status === 401 && typeof window !== "undefined" && !path.startsWith("/api/auth/") && !path.startsWith("/api/invitations/")) {
    window.location.href = "/login";
  }
  const data = await res.json().catch(() => ({}));
  // la réponse entière reste lisible sur l'erreur (ex. `totp: true` : la connexion demande le code de l'appli)
  if (!res.ok) throw Object.assign(new Error((data as { error?: string }).error ?? `Erreur ${res.status}`), { data });
  return data as T;
}
