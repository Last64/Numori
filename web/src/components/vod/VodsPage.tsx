"use client";

import { Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Team } from "@/lib/db";

type VodRow = { id: number; title: string; team_name: string; team_color: string; size: number; ready: number; notes: number; created_by: string; created_at: string; expires_at: string };
type VodList = { vods: VodRow[]; used: number; quota: number; maxSize: number; chunk: number };
type Upload = { name: string; sent: number; size: number; error?: string };

const TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const fmtSize = (b: number) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(1)} Go` : `${Math.max(1, Math.round(b / 1024 ** 2))} Mo`);
const daysLeft = (iso: string) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));

/**
 * Envoie un fichier par morceaux ; reprend là où le serveur en est si un morceau échoue (coupure, onglet en veille).
 * Renvoie l'identifiant de la VOD une fois complète.
 */
async function uploadFile(file: File, teamId: number, title: string, chunk: number, onProgress: (sent: number) => void) {
  const vod = await api<{ id: number }>("/api/vods", { method: "POST", json: { team_id: teamId, title, mime: file.type, size: file.size } });
  let offset = 0;
  let failures = 0;
  while (offset < file.size) {
    try {
      const res = await fetch(`/api/vods/${vod.id}/chunk?offset=${offset}`, {
        method: "PUT",
        headers: { "Content-Type": "application/octet-stream" },
        body: file.slice(offset, offset + chunk),
      });
      const data = (await res.json().catch(() => ({}))) as { received?: number; error?: string };
      if (res.status === 409 && typeof data.received === "number") offset = data.received;
      else if (!res.ok) throw new Error(data.error ?? `Erreur ${res.status}`);
      else offset = data.received ?? offset;
      failures = 0;
      onProgress(offset);
    } catch (err) {
      if (++failures > 5) throw err;
      await new Promise((r) => setTimeout(r, 2000 * failures));
    }
  }
  return vod.id;
}

/** VOD review : les vidéos du club, et le dépôt par glisser-déposer */
export default function VodsPage({ teams }: { teams: Team[] }) {
  const [list, setList] = useState<VodList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [teamId, setTeamId] = useState(teams[0]?.id ?? 0);
  const [over, setOver] = useState(false);
  const [upload, setUpload] = useState<Upload | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    api<VodList>("/api/vods")
      .then(setList)
      .catch((err) => setError((err as Error).message));
  }, []);
  useEffect(load, [load]);

  // quitter la page pendant un envoi le couperait
  useEffect(() => {
    if (!upload || upload.error) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [upload]);

  async function start(file: File | undefined) {
    if (!file || !list || upload) return;
    setError(null);
    if (!teamId) return setError("Crée d'abord une équipe");
    if (!TYPES.includes(file.type)) return setError("Format non lu par les navigateurs : dépose un MP4, un WebM ou un MOV (dans OBS : enregistrer en MP4)");
    if (file.size > list.maxSize) return setError(`La vidéo fait ${fmtSize(file.size)} : 2 Go au plus. Coupe-la ou baisse la qualité de l'enregistrement.`);
    const title = file.name.replace(/\.[^.]+$/, "").slice(0, 120);
    setUpload({ name: title, sent: 0, size: file.size });
    try {
      const id = await uploadFile(file, teamId, title, list.chunk, (sent) => setUpload((u) => u && { ...u, sent }));
      window.location.href = `/vods/${id}`;
    } catch (err) {
      setUpload((u) => u && { ...u, error: (err as Error).message });
      load();
    }
  }

  async function remove(v: VodRow) {
    if (!confirm(`Supprimer « ${v.title} » et ses ${v.notes} remarque${v.notes > 1 ? "s" : ""} ?`)) return;
    await api(`/api/vods/${v.id}`, { method: "DELETE" }).catch((err) => setError((err as Error).message));
    load();
  }

  const pct = upload ? Math.floor((upload.sent / upload.size) * 100) : 0;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">VOD review</h1>
        <p className="text-sm text-gray-400">Dépose une vidéo, laisse des remarques au bon moment et mentionne les joueurs concernés : ils sont prévenus sur Discord.</p>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          start(e.dataTransfer.files[0]);
        }}
        className={`card flex flex-col items-center gap-3 border-dashed p-8 text-center transition ${over ? "border-accent bg-accent/10" : ""}`}
      >
        {upload ? (
          <div className="w-full max-w-md space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <span className="truncate font-medium">{upload.name}</span>
              <span className="shrink-0 font-mono tabular-nums text-gray-400">
                {fmtSize(upload.sent)} / {fmtSize(upload.size)}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded bg-sunken" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
            </div>
            {upload.error ? (
              <p className="text-red-400">
                {upload.error}{" "}
                <button type="button" className="underline" onClick={() => setUpload(null)}>
                  Fermer
                </button>
              </p>
            ) : (
              <p className="text-gray-500">Envoi en cours ({pct} %). Garde cette page ouverte.</p>
            )}
          </div>
        ) : (
          <>
            <Upload className="h-8 w-8 text-gray-500" aria-hidden />
            <p className="text-sm">
              Glisse une vidéo ici, ou{" "}
              <button type="button" className="text-accent hover:underline" onClick={() => input.current?.click()}>
                choisis un fichier
              </button>
            </p>
            <p className="text-xs text-gray-500">MP4, WebM ou MOV, 2 Go au plus. Gardée {30} jours.</p>
            <div className="flex items-center gap-2 text-sm">
              <label htmlFor="vod-team" className="text-gray-400">
                Équipe
              </label>
              <select id="vod-team" className="input w-auto py-1" value={teamId} onChange={(e) => setTeamId(Number(e.target.value))}>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <input ref={input} type="file" accept={TYPES.join(",")} className="hidden" onChange={(e) => start(e.target.files?.[0])} />
          </>
        )}
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}

      <section className="space-y-2">
        {list && (
          <p className="text-xs text-gray-500">
            {fmtSize(list.used)} utilisés sur {fmtSize(list.quota)}
          </p>
        )}
        {!list && !error && <p className="text-sm text-gray-500">Chargement…</p>}
        {list && list.vods.length === 0 && <p className="text-sm text-gray-500">Aucune VOD pour l&apos;instant.</p>}
        <ul className="divide-y divide-line border-y border-line">
          {list?.vods.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm" style={{ borderLeft: `3px solid ${v.team_color}`, paddingLeft: 12 }}>
              {v.ready ? (
                <a href={`/vods/${v.id}`} className="min-w-0 flex-1 truncate font-medium hover:text-white">
                  {v.title}
                </a>
              ) : (
                <span className="min-w-0 flex-1 truncate text-gray-500">{v.title} (envoi interrompu)</span>
              )}
              <span className="text-gray-400">{v.team_name}</span>
              <span className="text-gray-500">
                {v.notes} remarque{v.notes > 1 ? "s" : ""}
              </span>
              <span className="text-gray-500">{fmtSize(v.size)}</span>
              <span className="text-gray-500" title={`Déposée par ${v.created_by}`}>
                effacée dans {daysLeft(v.expires_at)} j
              </span>
              <button type="button" className="text-xs text-gray-500 hover:text-red-400" onClick={() => remove(v)}>
                Supprimer
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
