"use client";

import { Compass, Play, Target, X } from "lucide-react";
import { useState } from "react";
import LinkedBoards from "@/components/board/LinkedBoards";
import { isBoardGame } from "@/lib/boardModel";
import type { GameConfig } from "@/lib/games";
import { EMPTY_STRAT, formatTimestamp, parseTimestamp, TOOL_PRESETS, vodLink, type StratHub as Hub } from "@/lib/strat";

const PLAN_HINTS: Record<string, { comps: string; bans: string }> = {
  valorant: { comps: "Ascent : Jett, Sova, Omen, Killjoy, Skye\nLotus : Raze, Fade, Astra, Cypher, Breach", bans: "Maps à bannir au veto : Icebox, Split" },
  lol: { comps: "Compo engage : Malphite, Lee Sin, Orianna, Jinx, Leona", bans: "Bans prévus : Kalista, Azir, Maokai" },
  cs2: { comps: "Mirage : exec A avec 2 smokes CT, split B…", bans: "Maps à bannir : Anubis, Ancient" },
  rocketleague: { comps: "Rotation : 3e homme haut, kickoff gauche…", bans: "—" },
  global: { comps: "Composition et rôles prévus", bans: "Bans / interdits prévus" },
};

/** Outils tactiques, VODs horodatées et plan de jeu d'un match ou d'un scrim */
export default function StratHub({
  game,
  value,
  onChange,
  eventId,
  plannedMaps,
}: {
  game: GameConfig;
  value: Hub | null;
  onChange: (v: Hub | null) => void;
  /** événement déjà enregistré : on peut lui attacher des tableaux de strat */
  eventId?: number;
  plannedMaps?: string[];
}) {
  const hub = value ?? EMPTY_STRAT;
  const set = (patch: Partial<Hub>) => onChange({ ...hub, ...patch });
  const [tool, setTool] = useState({ label: "", url: "" });
  const [vod, setVod] = useState({ url: hub.vods.at(-1)?.url ?? "", at: "", note: "" });
  const [focus, setFocus] = useState("");
  const hint = PLAN_HINTS[game.id] ?? PLAN_HINTS.global;
  const isUrl = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());
  const vodAt = parseTimestamp(vod.at || "0");

  return (
    <div className="space-y-5">
      {isBoardGame(game.id) && (
        <section>
          <span className="label">Tableaux de strat{game.id === "lol" ? " et drafts" : ""}</span>
          {eventId ? (
            <LinkedBoards eventId={eventId} game={game.id} plannedMaps={plannedMaps} editable />
          ) : (
            <p className="text-sm text-gray-500">Enregistre l&apos;événement pour lui ajouter des tableaux.</p>
          )}
        </section>
      )}
      <section>
        <span className="label">Outils tactiques</span>
        <ul className="space-y-1.5">
          {hub.tools.map((t, i) => (
            <li key={i} className="flex items-center gap-2 rounded-lg bg-raised px-3 py-2 text-sm">
              <Compass className="h-4 w-4 shrink-0 text-gray-400" aria-hidden />
              <a href={t.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-medium text-accent hover:underline">
                {t.label}
              </a>
              <span className="hidden max-w-40 truncate text-xs text-gray-500 sm:inline">{t.url.replace(/^https?:\/\//, "")}</span>
              <button type="button" aria-label="Retirer" className="text-gray-500 hover:text-red-400" onClick={() => set({ tools: hub.tools.filter((_, j) => j !== i) })}>
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {TOOL_PRESETS.map((p) => (
            <button key={p.label} type="button" className="rounded-md border border-line px-2 py-1 text-xs text-gray-400 hover:text-white" onClick={() => setTool({ label: p.label, url: p.url + "/" })}>
              + {p.label}
            </button>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-[1fr_2fr_auto] gap-1.5">
          <input className="input" placeholder="Nom" value={tool.label} onChange={(e) => setTool({ ...tool, label: e.target.value })} />
          <input className="input" type="url" placeholder="https://… (lien du tableau, du plan)" value={tool.url} onChange={(e) => setTool({ ...tool, url: e.target.value })} />
          <button
            type="button"
            className="btn-ghost"
            disabled={!isUrl(tool.url)}
            onClick={() => {
              set({ tools: [...hub.tools, { label: tool.label.trim() || new URL(tool.url.trim()).hostname, url: tool.url.trim() }] });
              setTool({ label: "", url: "" });
            }}
          >
            Ajouter
          </button>
        </div>
      </section>

      <section>
        <span className="label">VOD book</span>
        <ul className="space-y-1">
          {[...hub.vods]
            .map((v, i) => ({ v, i }))
            .sort((a, b) => a.v.url.localeCompare(b.v.url) || a.v.at - b.v.at)
            .map(({ v, i }) => (
              <li key={i} className="flex items-center gap-2 rounded-lg bg-raised px-3 py-1.5 text-sm">
                <a href={vodLink(v)} target="_blank" rel="noreferrer" className="shrink-0 rounded bg-violet/20 px-1.5 py-0.5 font-mono text-xs font-semibold text-violet hover:bg-violet/30">
                  <Play className="inline h-2.5 w-2.5 fill-current" aria-hidden /> {formatTimestamp(v.at)}
                </a>
                <span className="min-w-0 flex-1 truncate">{v.note || <span className="text-gray-500">{v.url}</span>}</span>
                <button type="button" aria-label="Retirer" className="text-gray-500 hover:text-red-400" onClick={() => set({ vods: hub.vods.filter((_, j) => j !== i) })}>
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </li>
            ))}
        </ul>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-[2fr_5rem_2fr_auto]">
          <input className="input" type="url" placeholder="Lien YouTube, Twitch, replay…" value={vod.url} onChange={(e) => setVod({ ...vod, url: e.target.value })} />
          <input className="input text-center font-mono" placeholder="12:34" value={vod.at} onChange={(e) => setVod({ ...vod, at: e.target.value })} aria-label="Moment (mm:ss)" />
          <input className="input" placeholder="Ce qu'il faut regarder" value={vod.note} onChange={(e) => setVod({ ...vod, note: e.target.value })} />
          <button
            type="button"
            className="btn-ghost"
            disabled={!isUrl(vod.url) || vodAt === null}
            onClick={() => {
              set({ vods: [...hub.vods, { url: vod.url.trim(), at: vodAt!, note: vod.note.trim() }] });
              setVod({ url: vod.url, at: "", note: "" });
            }}
          >
            Ajouter
          </button>
        </div>
        <p className="mt-1 text-[11px] text-gray-500">Le lien s&apos;ouvre directement au bon moment sur YouTube et Twitch.</p>
      </section>

      <section className="space-y-3">
        <span className="label">Plan de jeu</span>
        <div>
          <label className="mb-1 block text-xs text-gray-400">Compos cibles</label>
          <textarea className="input min-h-20" placeholder={hint.comps} value={hub.comps} onChange={(e) => set({ comps: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-gray-400">Bans prévus</label>
          <input className="input" placeholder={hint.bans} value={hub.bans} onChange={(e) => set({ bans: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-gray-400">Points de focus travaillés à l&apos;entraînement</label>
          <div className="flex flex-wrap gap-1.5">
            {hub.focus.map((f, i) => (
              <span key={i} className="flex items-center gap-1 rounded-md border border-accent/40 bg-accent/10 px-2.5 py-1 text-xs">
                <Target className="h-3 w-3 text-accent" aria-hidden /> {f}
                <button type="button" aria-label={`Retirer ${f}`} className="text-gray-400 hover:text-red-400" onClick={() => set({ focus: hub.focus.filter((_, j) => j !== i) })}>
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </span>
            ))}
            <input
              className="w-48 rounded-md border border-line bg-transparent px-2.5 py-1 text-xs outline-none focus:border-accent"
              placeholder="+ point de focus (Entrée)"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && focus.trim()) {
                  e.preventDefault();
                  set({ focus: [...hub.focus, focus.trim()] });
                  setFocus("");
                }
              }}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
