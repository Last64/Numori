"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

export type ReviewNote = { id: number; at: number; text: string; author: string; mentions: number[] };
export type ReviewPlayer = { id: number; name: string };

const clock = (sec: number) => {
  const t = Math.floor(sec);
  const h = Math.floor(t / 3600);
  const mm = String(Math.floor((t % 3600) / 60)).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(t % 60).padStart(2, "0")}`;
};

/**
 * Lecteur de VOD et remarques horodatées. Cliquer une remarque (ou son repère sous la vidéo) saute au moment.
 * Le staff ajoute une remarque au moment en cours et coche les joueurs à mentionner ; les joueurs lisent seulement.
 */
export default function VodReview({
  vodId,
  src,
  title,
  notes: initialNotes,
  players,
  editable,
  startAt = 0,
}: {
  vodId: number;
  src: string;
  title: string;
  notes: ReviewNote[];
  players: ReviewPlayer[];
  editable: boolean;
  startAt?: number;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [notes, setNotes] = useState(initialNotes);
  const [now, setNow] = useState(startAt);
  const [duration, setDuration] = useState(0);
  const [draft, setDraft] = useState<{ at: number; text: string; mentions: number[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const names = new Map(players.map((p) => [p.id, p.name]));

  // ouverte depuis une mention (?at=902) : on se place au bon moment dès que la vidéo est prête
  useEffect(() => {
    const v = video.current;
    if (!v || !startAt) return;
    const go = () => (v.currentTime = startAt);
    if (v.readyState >= 1) go();
    else v.addEventListener("loadedmetadata", go, { once: true });
  }, [startAt]);

  // durée pour placer les repères : la vidéo peut l'avoir trouvée avant que la page soit active,
  // et certains WebM (enregistrés dans le navigateur) ne la donnent qu'après coup
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const read = () => setDuration(Number.isFinite(v.duration) ? v.duration : 0);
    read();
    v.addEventListener("durationchange", read);
    return () => v.removeEventListener("durationchange", read);
  }, []);

  const seek = (at: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = at;
    v.focus();
  };

  // écrire une remarque met la vidéo en pause et retient le moment
  const openDraft = () => {
    const v = video.current;
    v?.pause();
    setDraft((d) => d ?? { at: v?.currentTime ?? 0, text: "", mentions: [] });
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      const note = await api<ReviewNote>(`/api/vods/${vodId}/notes`, { method: "POST", json: draft });
      setNotes((n) => [...n, note].sort((a, b) => a.at - b.at || a.id - b.id));
      setDraft(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(n: ReviewNote) {
    if (!confirm("Retirer cette remarque ?")) return;
    await api(`/api/vods/${vodId}/notes?note=${n.id}`, { method: "DELETE" }).catch((err) => setError((err as Error).message));
    setNotes((all) => all.filter((x) => x.id !== n.id));
  }

  // la remarque en cours : la dernière passée, dans les 5 secondes
  const active = [...notes].reverse().find((n) => n.at <= now + 0.25 && now - n.at < 5)?.id;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-2">
        <h1 className="font-display text-xl">{title}</h1>
        <video
          ref={video}
          src={src}
          controls
          preload="metadata"
          playsInline
          className="aspect-video w-full rounded-md bg-black"
          onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)}
        />
        {/* repères des remarques sous la vidéo */}
        {duration > 0 && notes.length > 0 && (
          <div className="relative h-3 rounded bg-sunken" aria-label="Repères des remarques">
            {notes.map((n) => (
              <button
                key={n.id}
                type="button"
                title={`${clock(n.at)} · ${n.text}`}
                aria-label={`Aller à ${clock(n.at)}`}
                onClick={() => seek(n.at)}
                className={`absolute top-0 h-3 w-1 -translate-x-1/2 rounded-sm ${n.id === active ? "bg-foreground" : n.mentions.length ? "bg-accent" : "bg-gray-500"}`}
                style={{ left: `${Math.min(100, (n.at / duration) * 100)}%` }}
              />
            ))}
          </div>
        )}
        {editable && !draft && (
          <button type="button" className="btn-primary" onClick={openDraft}>
            Remarque à {clock(now)}
          </button>
        )}
        {editable && draft && (
          <form onSubmit={save} className="card space-y-3 p-3">
            <div className="flex items-center gap-2 text-sm">
              <span className="rounded bg-violet/20 px-1.5 py-0.5 font-mono text-xs font-semibold text-violet">{clock(draft.at)}</span>
              <button type="button" className="text-xs text-gray-400 hover:text-foreground" onClick={() => setDraft({ ...draft, at: video.current?.currentTime ?? draft.at })}>
                Prendre le moment actuel
              </button>
            </div>
            <textarea
              className="input min-h-20"
              autoFocus
              maxLength={1000}
              placeholder="Ex. Tu peek seul sans info, attends le flash"
              value={draft.text}
              onChange={(e) => setDraft({ ...draft, text: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save(e);
              }}
            />
            {players.length > 0 && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Joueurs à mentionner">
                {players.map((p) => {
                  const on = draft.mentions.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setDraft({ ...draft, mentions: on ? draft.mentions.filter((x) => x !== p.id) : [...draft.mentions, p.id] })}
                      className={`rounded border px-2 py-0.5 text-xs ${on ? "border-accent bg-accent/15 text-foreground" : "border-line text-gray-400 hover:text-foreground"}`}
                    >
                      @{p.name}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="flex items-center gap-2">
              <button className="btn-primary" disabled={busy || !draft.text.trim()}>
                {draft.mentions.length ? "Enregistrer et prévenir" : "Enregistrer"}
              </button>
              <button type="button" className="btn-ghost" onClick={() => setDraft(null)}>
                Annuler
              </button>
              <span className="ml-auto text-xs text-gray-500">Ctrl + Entrée</span>
            </div>
          </form>
        )}
        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>

      <aside className="card flex max-h-[75vh] flex-col">
        <h2 className="border-b border-line px-4 py-3 font-display text-[15px]">
          Remarques <span className="font-sans text-sm font-normal text-gray-500">{notes.length}</span>
        </h2>
        <ul className="flex-1 divide-y divide-line overflow-y-auto text-sm">
          {notes.map((n) => (
            <li key={n.id} className={`group px-4 py-2.5 ${n.id === active ? "bg-raised" : ""}`}>
              <div className="flex items-start gap-2">
                <button type="button" onClick={() => seek(n.at)} className="shrink-0 rounded bg-violet/20 px-1.5 py-0.5 font-mono text-xs font-semibold text-violet hover:bg-violet/30">
                  {clock(n.at)}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-wrap break-words">{n.text}</p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {n.author}
                    {n.mentions.length > 0 && <> · pour {n.mentions.map((id) => `@${names.get(id) ?? "joueur retiré"}`).join(", ")}</>}
                  </p>
                </div>
                {editable && (
                  <button type="button" className="text-xs text-gray-500 opacity-0 hover:text-red-400 focus:opacity-100 group-hover:opacity-100" onClick={() => remove(n)}>
                    Retirer
                  </button>
                )}
              </div>
            </li>
          ))}
          {notes.length === 0 && (
            <li className="px-4 py-3 text-gray-500">{editable ? "Mets la vidéo au bon moment, puis « Remarque »." : "Pas encore de remarque."}</li>
          )}
        </ul>
      </aside>
    </div>
  );
}
