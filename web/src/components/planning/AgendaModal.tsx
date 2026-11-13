"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";

/** Agenda : un lien d'abonnement qui se met à jour tout seul, ou un fichier .ics ponctuel */
export default function AgendaModal({ downloadHref, onClose }: { downloadHref: string; onClose: () => void }) {
  const toast = useToast();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    api<{ url: string }>("/api/calendar/key")
      .then((r) => setUrl(r.url))
      .catch(() => {});
  }, []);
  const webcal = url?.replace(/^https?:/, "webcal:");

  async function renew() {
    if (!confirm("Créer un nouveau lien ? L'ancien cessera de marcher dans les agendas où il a été ajouté.")) return;
    const r = await api<{ url: string }>("/api/calendar/key", { method: "POST" });
    setUrl(r.url);
    toast("Nouveau lien créé");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4" onClick={onClose}>
      <div className="card my-8 w-full max-w-lg space-y-4 p-5" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Agenda">
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <h2 className="text-lg font-semibold">Ajouter à un agenda</h2>
            <p className="text-sm text-muted">Le planning du club dans Google Agenda ou sur ton téléphone, mis à jour tout seul.</p>
          </div>
          <button className="text-muted hover:text-foreground" onClick={onClose} aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div>
          <label className="label" htmlFor="agenda-url">
            Lien d&apos;abonnement
          </label>
          <div className="flex gap-2">
            <input id="agenda-url" className="input font-mono text-xs" readOnly value={url ?? "…"} onFocus={(e) => e.target.select()} />
            <button
              className="btn-ghost shrink-0"
              disabled={!url}
              onClick={() =>
                navigator.clipboard.writeText(url!).then(
                  () => toast("Lien copié"),
                  () => toast("Copie impossible", "error"),
                )
              }
            >
              Copier
            </button>
          </div>
          <p className="mt-1.5 text-xs text-muted">Ce lien donne accès au planning du club : ne le partage qu&apos;avec ton staff.</p>
        </div>
        <ul className="space-y-1.5 text-sm text-gray-300">
          <li>
            <b className="text-foreground">Google Agenda</b> : Autres agendas, « + », À partir de l&apos;URL, puis colle le lien.
          </li>
          <li>
            <b className="text-foreground">iPhone, Mac, Outlook</b> :{" "}
            {webcal ? (
              <a href={webcal} className="text-accent underline">
                ouvrir dans mon agenda
              </a>
            ) : (
              "ouvrir dans mon agenda"
            )}
            .
          </li>
        </ul>
        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          <a className="btn-ghost" href={downloadHref} download>
            Télécharger un fichier .ics
          </a>
          <button className="btn-ghost ml-auto text-muted" onClick={renew} disabled={!url}>
            Nouveau lien
          </button>
        </div>
      </div>
    </div>
  );
}
