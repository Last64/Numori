"use client";

import { ImageUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import type { ScoreboardReading, ScoreboardRow } from "@/lib/ai/scoreboard";
import type { Player } from "@/lib/db";

/**
 * « Lire un scoreboard » : on donne une capture de l'écran de fin de partie (fichier, glisser-déposer ou Ctrl+V),
 * Claude la lit, et on remplit la map. Les pseudos non reconnus s'associent à la main.
 */
export default function ScoreboardReader({
  eventId,
  players,
  onApply,
}: {
  eventId: number;
  players: Player[];
  onApply: (reading: { map: string | null; us: number | null; them: number | null; rows: (ScoreboardRow & { playerId: number })[] }) => void;
}) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [pending, setPending] = useState<ScoreboardReading | null>(null);
  const [assign, setAssign] = useState<Record<number, number | "">>({});

  useEffect(() => {
    api<{ configured: boolean }>("/api/ai/scoreboard")
      .then((r) => setConfigured(r.configured))
      .catch(() => setConfigured(false));
  }, []);

  async function read(file: File) {
    if (!file.type.startsWith("image/")) return toast("Il faut une image (capture d'écran)", "error");
    setBusy(true);
    setPending(null);
    setPreview(URL.createObjectURL(file));
    const form = new FormData();
    form.set("image", file);
    form.set("eventId", String(eventId));
    try {
      const res = await fetch("/api/ai/scoreboard", { method: "POST", body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? `Erreur ${res.status}`);
      const reading = json as ScoreboardReading;
      for (const w of reading.warnings) toast(w, "info");
      // tout est reconnu : on remplit directement ; sinon on demande d'associer les lignes restantes
      if (reading.rows.every((r) => r.playerId)) apply(reading, {});
      else {
        setPending(reading);
        setAssign({});
      }
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  function apply(reading: ScoreboardReading, manual: Record<number, number | "">) {
    const rows = reading.rows
      .map((r, i) => ({ ...r, playerId: r.playerId ?? (manual[i] || null) }))
      .filter((r): r is ScoreboardRow & { playerId: number } => !!r.playerId);
    onApply({ map: reading.map, us: reading.us, them: reading.them, rows });
    toast(`${rows.length} joueur${rows.length > 1 ? "s" : ""} rempli${rows.length > 1 ? "s" : ""} depuis la capture : vérifie avant d'enregistrer`);
    setPending(null);
    setPreview(null);
  }

  // Ctrl+V d'une capture n'importe où dans la fiche
  useEffect(() => {
    if (!configured) return;
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
      if (file && !busy) {
        e.preventDefault();
        read(file);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  });

  if (configured === null) return null;
  if (!configured) {
    return (
      <p className="text-[11px] text-gray-500">
        Lecture des captures de scoreboard : ajoute <code className="text-gray-400">ANTHROPIC_API_KEY</code> dans <code className="text-gray-400">web/.env.local</code>.
      </p>
    );
  }

  const used = new Set([...(pending?.rows.map((r) => r.playerId).filter(Boolean) ?? []), ...Object.values(assign).filter(Boolean)]);

  return (
    <div className="space-y-2">
      <div
        className={`flex flex-wrap items-center gap-3 rounded-lg border border-dashed px-3 py-2.5 text-xs transition ${busy ? "border-accent bg-accent/10" : "border-accent/40 bg-accent/[0.04]"}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files[0];
          if (file) read(file);
        }}
      >
        {/* aperçu local (blob:) de la capture : rien à optimiser, next/image ne s'applique pas */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview && <img src={preview} alt="" className="h-10 w-16 rounded object-cover opacity-80" />}
        <ImageUp className="h-4 w-4 shrink-0 text-accent" aria-hidden />
        <span className="flex-1 text-gray-300">
          {busy ? "Lecture de la capture…" : "Glisse, colle (Ctrl+V) ou choisis une capture du scoreboard pour remplir cette map."}
        </span>
        <button type="button" className="btn-ghost py-1 text-xs" disabled={busy} onClick={() => input.current?.click()}>
          Choisir une image
        </button>
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) read(file);
          }}
        />
      </div>

      {pending && (
        <div className="animate-slide space-y-2 rounded-lg border border-line bg-raised p-3 text-xs">
          <p className="text-gray-300">Ces pseudos n&apos;ont pas été reconnus : à qui correspondent-ils ?</p>
          {pending.rows.map((r, i) =>
            r.playerId ? null : (
              <div key={i} className="flex items-center gap-2">
                <span className="w-32 truncate font-medium">{r.name}</span>
                <span className="text-gray-500">=</span>
                <select className="input w-auto py-1" value={assign[i] ?? ""} onChange={(e) => setAssign({ ...assign, [i]: e.target.value ? Number(e.target.value) : "" })}>
                  <option value="">Ignorer</option>
                  {players.map((p) => (
                    <option key={p.id} value={p.id} disabled={used.has(p.id) && assign[i] !== p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            ),
          )}
          <div className="flex gap-2 pt-1">
            <button type="button" className="btn-primary py-1 text-xs" onClick={() => apply(pending, assign)}>
              Remplir la fiche
            </button>
            <button type="button" className="btn-ghost py-1 text-xs" onClick={() => setPending(null)}>
              Annuler
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
