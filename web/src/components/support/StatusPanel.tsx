"use client";

import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import type { ServiceState, ServiceStatus } from "@/lib/status";

const STATE: Record<ServiceState, { label: string; color: string }> = {
  ok: { label: "Opérationnel", color: "#4f9e72" },
  info: { label: "Information", color: "#3b82f6" },
  degraded: { label: "Perturbé", color: "#cf9440" },
  maintenance: { label: "Maintenance", color: "#8b93a7" },
  down: { label: "Hors service", color: "#d0595f" },
  unknown: { label: "Inconnu", color: "#64748b" },
};

/** État du club (base, bot, webhooks) et des services de jeu externes */
export default function StatusPanel() {
  const toast = useToast();
  const [data, setData] = useState<{ checkedAt: string; services: ServiceStatus[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (refresh = false) => {
      setLoading(true);
      try {
        setData(await api(`/api/status${refresh ? "?refresh=1" : ""}`));
        setError(null);
        if (refresh) toast("Statuts mis à jour", "info");
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    api<{ checkedAt: string; services: ServiceStatus[] }>("/api/status")
      .then(setData)
      .catch((err) => setError((err as Error).message));
  }, []);

  const problems = data?.services.filter((s) => s.state === "down" || s.state === "degraded") ?? [];
  const groups = ["Club", "Jeux", "Plateformes"] as const;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-4">
        <span
          className="h-3 w-3 rounded-full"
          style={{ background: problems.length ? "#cf9440" : "#4f9e72" }}
        />
        <div className="flex-1">
          <div className="text-sm font-semibold">{!data ? "Vérification…" : problems.length ? `${problems.length} service${problems.length > 1 ? "s" : ""} perturbé${problems.length > 1 ? "s" : ""}` : "Tout fonctionne"}</div>
          {data && <div className="text-xs text-gray-500">Vérifié à {new Date(data.checkedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</div>}
        </div>
        <button className="btn-ghost py-1.5" disabled={loading} onClick={() => load(true)}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden /> Actualiser
        </button>
      </div>
      <div className="space-y-6">
        {error && <p className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        {data &&
          groups.map((g) => (
            <section key={g}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">{g}</h3>
              <ul className="grid gap-2 md:grid-cols-2">
                {data.services
                  .filter((s) => s.group === g)
                  .map((s) => (
                    <li key={s.id} className="card flex items-start gap-3 p-3">
                      <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: STATE[s.state].color }} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-sm font-medium">
                          {s.url ? (
                            <a href={s.url} target="_blank" rel="noreferrer" className="hover:underline">
                              {s.name}
                            </a>
                          ) : (
                            s.name
                          )}
                          <span className="ml-auto shrink-0 text-xs font-semibold" style={{ color: STATE[s.state].color }}>
                            {STATE[s.state].label}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-gray-400">{s.detail}</p>
                      </div>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
      </div>
    </div>
  );
}
