"use client";

import { CalendarPlus, Copy, Send, Siren } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";

/**
 * Message Discord d'un événement : copier pour le coller soi-même, ou envoyer par le webhook de l'équipe.
 * `kind: "sub"` prépare l'appel aux remplaçants.
 */
export function useDiscordMessage(eventId: number) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(kind: "announce" | "sub", send: boolean) {
    setBusy(true);
    setStatus(null);
    try {
      const { content } = await api<{ content: string }>(`/api/events/${eventId}/discord`, { method: "POST", json: { kind, send } });
      if (send) setStatus("Envoyé sur le salon Discord de l'équipe");
      else {
        await navigator.clipboard.writeText(content);
        setStatus("Message copié, colle-le dans Discord");
      }
    } catch (err) {
      setStatus(`Erreur : ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }
  return { run, status, busy };
}

export default function DiscordActions({ eventId, hasWebhook, canSub }: { eventId: number; hasWebhook: boolean; canSub: boolean }) {
  const { run, status, busy } = useDiscordMessage(eventId);
  return (
    <div className="space-y-2">
      {canSub && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3">
          <span className="flex flex-1 items-center gap-2 text-sm text-red-200"><Siren className="h-4 w-4 shrink-0" aria-hidden /> Un titulaire est absent et l&apos;événement commence bientôt.</span>
          <button type="button" className="btn-danger" disabled={busy} onClick={() => run("sub", hasWebhook)}>
            Appel sub {hasWebhook ? "" : "(copier)"}
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost" disabled={busy} onClick={() => run("announce", false)}>
          <Copy className="h-4 w-4" aria-hidden /> Copier le message Discord
        </button>
        <button
          type="button"
          className="btn-ghost"
          disabled={busy || !hasWebhook}
          title={hasWebhook ? "Envoie l'annonce sur le salon de l'équipe" : "Ajoute le webhook de l'équipe dans l'onglet Équipes"}
          onClick={() => run("announce", true)}
        >
          <Send className="h-4 w-4" aria-hidden /> Envoyer sur Discord
        </button>
        <a className="btn-ghost" href={`/api/calendar?event=${eventId}`} download>
          <CalendarPlus className="h-4 w-4" aria-hidden /> Ajouter à mon agenda
        </a>
      </div>
      {status && <p className={`text-xs ${!status.startsWith("Erreur") ? "text-accent" : "text-red-400"}`}>{status}</p>}
    </div>
  );
}
