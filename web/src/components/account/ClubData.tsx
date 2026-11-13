"use client";

import { Download, Trash2 } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";

/** Pour le propriétaire : exporter toutes les données du club, ou supprimer l'espace pour de bon */
export default function ClubData({ clubName }: { clubName: string }) {
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    try {
      await api("/api/workspace", { method: "DELETE", json: { confirm: typed } });
      window.location.href = "/";
    } catch (err) {
      toast((err as Error).message, "error");
      setBusy(false);
    }
  }

  return (
    <section className="card space-y-4 p-5">
      <div>
        <h2 className="font-semibold">Données du club</h2>
        <p className="text-sm text-muted">Tout ce que Numori garde pour ton club t&apos;appartient : tu peux le récupérer ou l&apos;effacer quand tu veux.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <a className="btn-ghost" href="/api/workspace" download>
          <Download className="h-4 w-4" aria-hidden /> Exporter les données (JSON)
        </a>
        <button className="btn-ghost text-red-300" onClick={() => setConfirming(!confirming)}>
          <Trash2 className="h-4 w-4" aria-hidden /> Supprimer l&apos;espace
        </button>
      </div>
      {confirming && (
        <div className="space-y-3 rounded-md border border-red-500/40 bg-sunken p-4 text-sm">
          <p className="text-gray-200">
            Tout sera effacé définitivement : équipes, joueurs, planning, dispos, strats, tournois, tickets et les comptes de ton staff. Ça ne
            peut pas être annulé. Pense à exporter les données avant.
          </p>
          <label className="block">
            <span className="label">Pour confirmer, recopie le nom du club : {clubName}</span>
            <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </label>
          <button className="btn-danger" disabled={busy || typed.trim() !== clubName} onClick={remove}>
            {busy ? "Suppression…" : "Supprimer définitivement"}
          </button>
        </div>
      )}
    </section>
  );
}
