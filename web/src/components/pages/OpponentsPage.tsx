"use client";

import { ExternalLink, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Nav from "@/components/Nav";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import { EVENT_TYPE_INFO } from "@/lib/labels";
import type { OpponentDetail, OpponentSummary } from "@/lib/opponents";
import { normalize } from "@/lib/text";

const OUTCOME = { W: { letter: "V", color: "#4f9e72" }, L: { letter: "D", color: "#d0595f" }, D: { letter: "N", color: "#94a3b8" } } as const;
const fmt = (iso: string, withYear = false) =>
  new Date(iso).toLocaleDateString("fr-FR", { weekday: withYear ? undefined : "short", day: "numeric", month: "short", year: withYear ? "numeric" : undefined });
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

function Record({ o }: { o: Pick<OpponentSummary, "wins" | "losses" | "draws" | "played"> }) {
  if (!o.played) return <span className="text-muted">Pas encore de score</span>;
  return (
    <span className="font-mono tabular-nums">
      <span style={{ color: OUTCOME.W.color }}>{o.wins}V</span> <span style={{ color: OUTCOME.L.color }}>{o.losses}D</span>
      {o.draws ? <span className="text-muted"> {o.draws}N</span> : null}
    </span>
  );
}

/** Adversaires : la liste à gauche (bilan, prochain match), la fiche choisie à droite. /adversaires?nom=X ouvre une fiche */
export default function OpponentsPage({ initial, initialDetail }: { initial: OpponentSummary[] | null; initialDetail: OpponentDetail | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [list, setList] = useState<OpponentSummary[] | null>(initial);
  const [q, setQ] = useState("");
  const name = params.get("nom");
  const creating = params.get("nouvelle") === "1";

  const reload = () => api<OpponentSummary[]>("/api/opponents").then(setList);
  useEffect(() => {
    if (!initial) api<OpponentSummary[]>("/api/opponents").then(setList).catch(() => setList([]));
  }, [initial]);

  const shown = useMemo(() => (list ?? []).filter((o) => !q.trim() || normalize(o.name).includes(normalize(q.trim()))), [list, q]);
  const selected = name ?? (creating ? null : list?.[0]?.name ?? null);
  const open = (n: string | null) => router.replace(n === null ? `${pathname}?nouvelle=1` : `${pathname}?nom=${encodeURIComponent(n)}`, { scroll: false });

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[19rem_minmax(0,1fr)]">
          <div className="min-w-0">
            <div className="flex items-center justify-between">
              <h1 className="font-display text-2xl font-semibold">Adversaires</h1>
              <button className="btn-primary px-2.5 py-1.5" onClick={() => open(null)}>
                <Plus className="h-4 w-4" aria-hidden /> Fiche
              </button>
            </div>
            {(list?.length ?? 0) > 6 && (
              <label className="relative mt-4 block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                <input className="input pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher une équipe" aria-label="Chercher un adversaire" />
              </label>
            )}
            <ul className="mt-4 space-y-1">
              {!list && <li className="text-sm text-muted">Chargement…</li>}
              {list?.length === 0 && (
                <li className="rounded-md border border-dashed border-line p-4 text-sm text-muted">
                  Les adversaires apparaissent ici dès qu&apos;un scrim ou un match du planning a un adversaire. Tu peux aussi créer une fiche à l&apos;avance.
                </li>
              )}
              {shown.map((o) => {
                const active = !creating && selected !== null && normalize(selected) === normalize(o.name);
                return (
                  <li key={o.key}>
                    <button
                      onClick={() => open(o.name)}
                      aria-current={active ? "true" : undefined}
                      className={`w-full rounded-md border px-3 py-2.5 text-left transition ${active ? "border-line-strong bg-raised" : "border-transparent hover:bg-raised"}`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate font-medium">{o.name}</span>
                        <span className="text-xs">
                          <Record o={o} />
                        </span>
                      </span>
                      <span className="block text-xs text-muted">
                        {o.nextAt ? `Prochain : ${fmt(o.nextAt)}` : o.lastAt ? `Dernier : ${fmt(o.lastAt, true)}` : "Fiche sans rencontre"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="min-w-0">
            {creating ? (
              <FileForm
                key="new"
                initial={{ name: "", notes: "", players: [], link: null }}
                isNew
                onSaved={async (n) => {
                  await reload();
                  open(n);
                }}
              />
            ) : selected ? (
              <Detail
                key={normalize(selected)}
                name={selected}
                initial={initialDetail && initialDetail.key === normalize(selected).trim().replace(/\s+/g, " ") ? initialDetail : null}
                onChanged={reload}
                onDeleted={async () => {
                  await reload();
                  router.replace(pathname);
                }}
              />
            ) : null}
          </div>
        </div>
      </main>
    </>
  );
}

function Detail({ name, initial, onChanged, onDeleted }: { name: string; initial: OpponentDetail | null; onChanged: () => void; onDeleted: () => void }) {
  const [o, setO] = useState<OpponentDetail | null>(initial);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (initial) return;
    api<OpponentDetail>(`/api/opponents/file?nom=${encodeURIComponent(name)}`)
      .then(setO)
      .catch((err) => setError((err as Error).message));
  }, [name, initial]);
  if (error) return <p className="rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>;
  if (!o) return <p className="text-sm text-muted">Chargement…</p>;
  const teamOf = (id: number) => o.teams.find((t) => t.id === id);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-semibold">{o.name}</h2>
          <p className="text-sm text-gray-400">
            <Record o={o} />
            {o.played ? ` sur ${o.played} rencontre${o.played > 1 ? "s" : ""}` : ""}
            {o.teams.length ? ` · contre ${o.teams.map((t) => t.name).join(", ")}` : ""}
          </p>
        </div>
        {o.file.link && (
          <a href={o.file.link} target="_blank" rel="noopener noreferrer nofollow" className="btn-ghost py-1.5">
            <ExternalLink className="h-4 w-4" aria-hidden /> Leur page
          </a>
        )}
      </header>

      {o.upcoming.length > 0 && (
        <section className="card p-5">
          <h3 className="mb-3 font-semibold">À venir</h3>
          <ul className="divide-y divide-line text-sm">
            {o.upcoming.map((m) => (
              <li key={m.id}>
                <Link href={`/matchs/${m.id}`} className="flex items-center gap-3 py-2 hover:text-white">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: teamOf(m.team_id)?.color }} aria-hidden />
                  <span className="w-28 shrink-0 text-gray-300">
                    {fmt(m.start_at)} <span className="font-mono text-xs text-muted">{fmtTime(m.start_at)}</span>
                  </span>
                  <span className="min-w-0 flex-1 truncate">{m.title}</span>
                  <span className="text-xs text-muted">{EVENT_TYPE_INFO[m.type].label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="card p-5">
          <h3 className="mb-3 font-semibold">Maps</h3>
          {o.maps.length ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-muted">
                  <th className="pb-2 font-semibold">Map</th>
                  <th className="pb-2 text-right font-semibold">Jouée</th>
                  <th className="pb-2 text-right font-semibold">Bilan</th>
                  <th className="pb-2 text-right font-semibold">Rounds</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {o.maps.map((m) => (
                  <tr key={m.map}>
                    <td className="py-1.5">{m.map}</td>
                    <td className="py-1.5 text-right font-mono tabular-nums text-gray-400">{m.played}</td>
                    <td className="py-1.5 text-right">
                      <Record o={{ ...m, draws: m.played - m.wins - m.losses }} />
                    </td>
                    <td className="py-1.5 text-right font-mono tabular-nums text-gray-400">
                      {m.roundsUs}-{m.roundsThem}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-muted">Les maps apparaissent quand le score par map est saisi après un match.</p>
          )}
        </section>

        <section className="card p-5">
          <h3 className="mb-3 font-semibold">Historique</h3>
          {o.matches.length ? (
            <ul className="divide-y divide-line text-sm">
              {o.matches.slice(0, 12).map((m) => (
                <li key={m.id}>
                  <Link href={`/matchs/${m.id}`} className="flex items-center gap-3 py-2 hover:text-white">
                    <span className="w-5 text-center text-xs font-bold" style={{ color: m.result ? OUTCOME[m.result.outcome].color : undefined }}>
                      {m.result ? OUTCOME[m.result.outcome].letter : "–"}
                    </span>
                    <span className="w-10 font-mono tabular-nums">{m.result ? `${m.result.scoreUs}-${m.result.scoreThem}` : ""}</span>
                    <span className="min-w-0 flex-1 truncate text-gray-400">{m.title}</span>
                    <span className="text-xs text-muted">{fmt(m.start_at, true)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Pas encore de rencontre passée.</p>
          )}
        </section>
      </div>

      {o.strats.length > 0 && (
        <section className="card p-5">
          <h3 className="mb-3 font-semibold">Strats préparées</h3>
          <ul className="flex flex-wrap gap-2 text-sm">
            {o.strats.map((s) => (
              <li key={s.id}>
                <Link href={`/strats/${s.id}`} className="block rounded-md border border-line px-3 py-1.5 hover:border-line-strong">
                  {s.title} <span className="text-muted">· {s.map}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <FileForm
        initial={o.file}
        hasFile={o.hasFile}
        onSaved={(_, saved) => {
          if (saved) setO(saved);
          onChanged();
        }}
        onDeleted={onDeleted}
      />
    </div>
  );
}

function FileForm({
  initial,
  isNew,
  hasFile,
  onSaved,
  onDeleted,
}: {
  initial: { name: string; notes: string; players: string[]; link: string | null };
  isNew?: boolean;
  hasFile?: boolean;
  onSaved: (name: string, saved?: OpponentDetail) => void;
  onDeleted?: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState(initial.name);
  const [notes, setNotes] = useState(initial.notes);
  const [players, setPlayers] = useState(initial.players.join("\n"));
  const [link, setLink] = useState(initial.link ?? "");
  const [saving, setSaving] = useState(false);
  const list = players
    .split(/[\n,]/)
    .map((p) => p.trim())
    .filter(Boolean);
  const dirty = isNew || name !== initial.name || notes !== initial.notes || list.join("\n") !== initial.players.join("\n") || link !== (initial.link ?? "");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await api<OpponentDetail>("/api/opponents/file", { method: "PUT", json: { name, notes, players: list, link } });
      toast("Fiche enregistrée");
      onSaved(saved.name, saved);
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="card space-y-4 p-5">
      <div>
        <h3 className="font-semibold">{isNew ? "Nouvelle fiche adversaire" : "Fiche"}</h3>
        <p className="text-sm text-gray-400">
          {isNew
            ? "Le bilan se remplit tout seul avec les scrims et matchs du planning qui ont ce nom en adversaire."
            : "Ce que le staff sait de cette équipe : style de jeu, joueurs clés, ce qui a marché contre elle."}
        </p>
      </div>
      {isNew && (
        <div>
          <label className="label" htmlFor="opp-name">
            Nom de l&apos;équipe
          </label>
          <input id="opp-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus placeholder="Ex. Team Vortex" />
        </div>
      )}
      <div>
        <label className="label" htmlFor="opp-notes">
          Notes
        </label>
        <textarea
          id="opp-notes"
          className="input min-h-32 text-sm"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={5000}
          placeholder="Jouent beaucoup B sur Ascent, IGL agressif en début de half, faibles en retake…"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="opp-players">
            Joueurs
          </label>
          <textarea id="opp-players" className="input min-h-24 text-sm" value={players} onChange={(e) => setPlayers(e.target.value)} placeholder={"Un par ligne\nZyro (IGL)\nKash"} />
        </div>
        <div>
          <label className="label" htmlFor="opp-link">
            Lien (Liquipedia, VLR, HLTV…)
          </label>
          <input id="opp-link" className="input" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" maxLength={300} />
        </div>
      </div>
      <div className="flex gap-2 border-t border-line pt-4">
        {hasFile && onDeleted && (
          <button
            type="button"
            className="btn-ghost text-red-300"
            onClick={async () => {
              if (!confirm("Supprimer les notes de cette fiche ? Les matchs contre cette équipe restent au planning.")) return;
              try {
                await api(`/api/opponents/file?nom=${encodeURIComponent(initial.name)}`, { method: "DELETE" });
                toast("Fiche supprimée");
                onDeleted();
              } catch (err) {
                toast((err as Error).message, "error");
              }
            }}
          >
            <Trash2 className="h-4 w-4" aria-hidden /> Supprimer la fiche
          </button>
        )}
        <button className="btn-primary ml-auto" disabled={saving || !dirty || !name.trim()}>
          {saving ? "Enregistrement…" : isNew ? "Créer la fiche" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
