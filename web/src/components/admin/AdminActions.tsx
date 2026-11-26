"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import type { Fix } from "@/lib/admin";

/** Ouvre l'espace d'un club en mode support, puis va sur son planning */
export function SupportButton({ ws, name, className = "btn-ghost py-1" }: { ws: number; name: string; className?: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        if (!confirm(`Ouvrir l'espace de « ${name} » en mode support ? Tu auras les droits du propriétaire pendant 2 heures, et chaque modification sera notée.`)) return;
        setBusy(true);
        try {
          await api("/api/admin/support", { method: "POST", json: { ws } });
          window.location.href = "/planning";
        } catch (err) {
          toast((err as Error).message, "error");
          setBusy(false);
        }
      }}
    >
      Mode support
    </button>
  );
}

/** Une correction rapide (avec confirmation), puis la fiche se recharge */
export function FixButton({ action, id, label, question }: { action: Fix; id: number; label: string; question: string }) {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="text-xs text-gray-400 underline-offset-2 hover:text-foreground hover:underline disabled:opacity-50"
      disabled={busy}
      onClick={async () => {
        if (!confirm(question)) return;
        setBusy(true);
        try {
          const res = await api<{ token?: string }>("/api/admin/fix", { method: "POST", json: { action, id } });
          if (res.token) {
            // lien de nouveau mot de passe : à copier et envoyer en MP (le site n'envoie pas d'e-mail)
            const url = `${window.location.origin}/invitation/${res.token}`;
            await navigator.clipboard.writeText(url).catch(() => {});
            prompt("Lien copié. Envoie-le en message privé (valable 7 jours, une seule fois) :", url);
          } else toast("C'est fait");
          router.refresh();
        } catch (err) {
          toast((err as Error).message, "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      {label}
    </button>
  );
}
