"use client";

import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";

type Settings = { enabled: boolean; slug: string; roster: boolean };

/** Pour le propriétaire : la page publique du club (équipes, prochains matchs, résultats), à partager */
export default function PublicPage() {
  const toast = useToast();
  const [s, setS] = useState<Settings | null>(null);
  const [slug, setSlug] = useState("");
  const [roster, setRoster] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Settings>("/api/workspace/public")
      .then((x) => {
        setS(x);
        setSlug(x.slug);
        setRoster(x.roster);
      })
      .catch(() => {});
  }, []);
  if (!s) return null;
  const url = `${window.location.origin}/club/${s.slug}`;

  async function save(enabled: boolean) {
    setBusy(true);
    try {
      const x = await api<Settings>("/api/workspace/public", { method: "PUT", json: { enabled, slug, roster } });
      setS(x);
      setSlug(x.slug);
      setRoster(x.roster);
      toast(enabled ? "Page publique en ligne" : "Page publique désactivée");
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card space-y-4 p-5">
      <div>
        <h2 className="font-semibold">Page publique du club</h2>
        <p className="text-sm text-muted">
          Une page à partager (réseaux, Discord, bio) avec tes équipes, les prochains matchs officiels et tournois, et les derniers résultats. Les scrims, les entraînements
          et les notes restent privés.
        </p>
      </div>
      {s.enabled && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-sunken px-3 py-2 text-sm">
          <span className="min-w-0 flex-1 truncate font-mono text-xs">{url}</span>
          <button className="btn-ghost py-1 text-xs" onClick={() => navigator.clipboard.writeText(url).then(() => toast("Lien copié"), () => toast("Copie impossible", "error"))}>
            Copier
          </button>
          <a href={url} target="_blank" rel="noopener" className="btn-ghost py-1 text-xs">
            <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Voir
          </a>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="pp-slug">
            Adresse
          </label>
          <div className="flex items-center rounded-md border border-line bg-sunken pl-3 text-sm focus-within:border-line-strong">
            <span className="text-muted">numori.fr/club/</span>
            <input
              id="pp-slug"
              className="min-w-0 flex-1 bg-transparent px-1 py-2 outline-none"
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
              maxLength={40}
            />
          </div>
        </div>
        <label className="flex items-center gap-2 pb-2 text-sm text-gray-300">
          <input type="checkbox" checked={roster} onChange={(e) => setRoster(e.target.checked)} className="accent-[#5b6ee1]" />
          Afficher les pseudos des joueurs
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        {s.enabled && (
          <button className="btn-ghost" disabled={busy} onClick={() => save(false)}>
            Désactiver
          </button>
        )}
        <button className="btn-primary ml-auto" disabled={busy || slug.length < 3 || (s.enabled && slug === s.slug && roster === s.roster)} onClick={() => save(true)}>
          {s.enabled ? "Enregistrer" : "Mettre la page en ligne"}
        </button>
      </div>
    </section>
  );
}
