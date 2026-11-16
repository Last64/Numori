"use client";

import { Check, Send, X } from "lucide-react";
import { useState } from "react";
import { GameBadge } from "@/components/GameSelect";
import Nav from "@/components/Nav";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import { gameOfTeam, getGame } from "@/lib/games";
import type { TeamWithPlayers } from "@/lib/queries";
import type { MyOffer, PublicOffer, myRequests } from "@/lib/scrims";

type Board = { open: PublicOffer[]; mine: MyOffer[]; requests: ReturnType<typeof myRequests> };
type Tab = "open" | "mine" | "requests";

const when = (start: string, end: string) => {
  const s = new Date(start);
  const day = s.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const t = (d: Date) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${t(s)} - ${t(new Date(end))}`;
};
const FORMATS = ["BO1", "BO2", "BO3", "BO5", "BO7", "2 maps", "3 maps", "24 rounds", "2 games", "3 games"];

/** Bourse aux scrims : les créneaux des autres clubs, les siens, et ses demandes */
export default function ScrimsPage({ initial, teams }: { initial: Board; teams: TeamWithPlayers[] }) {
  const toast = useToast();
  const [board, setBoard] = useState(initial);
  const [tab, setTab] = useState<Tab>("open");
  const [game, setGame] = useState("all");
  const reload = () => api<Board>("/api/scrims").then(setBoard);
  const games = [...new Set(board.open.map((o) => o.game))];
  const open = board.open.filter((o) => game === "all" || o.game === game);
  const waiting = board.mine.reduce((n, o) => n + (o.status === "OPEN" ? o.requests.filter((r) => r.status === "PENDING").length : 0), 0);

  const act = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      toast(done);
      await reload();
    } catch (err) {
      toast((err as Error).message, "error");
    }
  };

  const tabs: [Tab, string][] = [
    ["open", `Créneaux disponibles (${board.open.length})`],
    ["mine", `Mes créneaux${waiting ? ` · ${waiting} à traiter` : ""}`],
    ["requests", `Mes demandes (${board.requests.length})`],
  ];

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-semibold">Scrims</h1>
          <p className="text-sm text-gray-400">
            Trouve des adversaires parmi les clubs sur Numori. Publie un créneau libre ou propose ton équipe sur celui d&apos;un autre club : une fois accepté, le scrim
            s&apos;ajoute au planning des deux clubs.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center gap-2" role="tablist">
              {tabs.map(([t, label]) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`rounded-md border px-3 py-1.5 text-sm transition ${tab === t ? "border-line-strong bg-raised font-medium" : "border-transparent text-gray-400 hover:text-white"}`}
                >
                  {label}
                </button>
              ))}
              {tab === "open" && games.length > 1 && (
                <select className="input ml-auto w-auto py-1.5 text-sm" value={game} onChange={(e) => setGame(e.target.value)} aria-label="Jeu">
                  <option value="all">Tous les jeux</option>
                  {games.map((g) => (
                    <option key={g} value={g}>
                      {getGame(g).name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {tab === "open" &&
              (open.length ? (
                <ul className="space-y-2">
                  {open.map((o) => (
                    <OpenOffer key={o.id} o={o} teams={teams.filter((t) => gameOfTeam(t.game).id === o.game)} onRequest={(json) => act(() => api(`/api/scrims/${o.id}`, { method: "POST", json }), "Demande envoyée au club")} />
                  ))}
                </ul>
              ) : (
                <Empty>Pas de créneau d&apos;un autre club pour tes jeux en ce moment. Publie le tien : les clubs qui jouent au même jeu le verront ici.</Empty>
              ))}

            {tab === "mine" &&
              (board.mine.length ? (
                <ul className="space-y-2">
                  {board.mine.map((o) => (
                    <li key={o.id} className="card space-y-3 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <GameBadge game={getGame(o.game)} />
                        <span className="font-medium">{when(o.start_at, o.end_at)}</span>
                        <span className="text-sm text-gray-400">· {o.team}</span>
                        <span className={`ml-auto rounded px-2 py-0.5 text-xs font-medium ${o.status === "TAKEN" ? "bg-green-500/10 text-green-300" : "bg-raised text-gray-300"}`}>
                          {o.status === "TAKEN" ? "Scrim trouvé, au planning" : "Ouvert"}
                        </span>
                      </div>
                      <Details level={o.level} format={o.format} notes={o.notes} />
                      {o.requests.length ? (
                        <ul className="divide-y divide-line rounded-md border border-line">
                          {o.requests.map((r) => (
                            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                              <span className="min-w-0 flex-1">
                                <span className="font-medium">{r.team}</span> <span className="text-gray-400">· {r.club}</span>
                                {r.message && <span className="block text-gray-400">« {r.message} »</span>}
                                {r.contact && <span className="block text-xs text-muted">Contact : {r.contact}</span>}
                              </span>
                              {r.status === "PENDING" && o.status === "OPEN" ? (
                                <span className="flex gap-1.5">
                                  <button className="btn-primary px-2.5 py-1 text-xs" onClick={() => act(() => api(`/api/scrims/requests/${r.id}`, { method: "PATCH", json: { action: "accept" } }), "Scrim accepté : il est au planning")}>
                                    <Check className="h-3.5 w-3.5" aria-hidden /> Accepter
                                  </button>
                                  <button className="btn-ghost px-2.5 py-1 text-xs" onClick={() => act(() => api(`/api/scrims/requests/${r.id}`, { method: "PATCH", json: { action: "decline" } }), "Demande refusée")}>
                                    Refuser
                                  </button>
                                </span>
                              ) : (
                                <span className={`text-xs ${r.status === "ACCEPTED" ? "text-green-300" : "text-muted"}`}>{r.status === "ACCEPTED" ? "Acceptée" : "Refusée"}</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-gray-500">Pas encore d&apos;équipe proposée. Tu seras prévenu sur tes appareils (notifications du staff, dans Accès).</p>
                      )}
                      {o.status === "OPEN" && (
                        <button className="text-xs text-gray-500 hover:text-red-300" onClick={() => confirm("Retirer ce créneau ?") && act(() => api(`/api/scrims/${o.id}`, { method: "DELETE" }), "Créneau retiré")}>
                          Retirer le créneau
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>Tu n&apos;as pas de créneau publié. Utilise le formulaire pour en proposer un.</Empty>
              ))}

            {tab === "requests" &&
              (board.requests.length ? (
                <ul className="space-y-2">
                  {board.requests.map((r) => (
                    <li key={r.id} className="card flex flex-wrap items-center gap-x-3 gap-y-1 p-4 text-sm">
                      <GameBadge game={getGame(r.game)} />
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{when(r.start_at, r.end_at)}</span>
                        <span className="block text-gray-400">
                          {r.myTeam} contre {r.team} · {r.club}
                        </span>
                        {r.contact && <span className="block text-xs text-muted">Contact : {r.contact}</span>}
                      </span>
                      <span className={`text-xs ${r.status === "ACCEPTED" ? "text-green-300" : r.status === "DECLINED" ? "text-muted" : "text-amber-300"}`}>
                        {r.status === "ACCEPTED" ? "Accepté, au planning" : r.status === "DECLINED" ? "Pas retenue" : "En attente"}
                      </span>
                      {r.status === "PENDING" && (
                        <button className="text-xs text-gray-500 hover:text-red-300" onClick={() => act(() => api(`/api/scrims/requests/${r.id}`, { method: "PATCH", json: { action: "withdraw" } }), "Demande retirée")}>
                          Retirer
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>Tu n&apos;as proposé ton équipe sur aucun créneau.</Empty>
              ))}
          </section>

          <NewOffer teams={teams} onCreated={() => reload().then(() => setTab("mine"))} />
        </div>
      </main>
    </>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-dashed border-line p-6 text-center text-sm text-gray-500">{children}</p>;
}

function Details({ level, format, notes }: { level: string | null; format: string | null; notes: string | null }) {
  if (!level && !format && !notes) return null;
  return (
    <p className="text-sm text-gray-400">
      {[level && `Niveau : ${level}`, format].filter(Boolean).join(" · ")}
      {notes && <span className="block text-gray-500">{notes}</span>}
    </p>
  );
}

function OpenOffer({ o, teams, onRequest }: { o: PublicOffer; teams: TeamWithPlayers[]; onRequest: (json: Record<string, unknown>) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [teamId, setTeamId] = useState(teams[0]?.id ?? 0);
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  return (
    <li className="card space-y-2 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <GameBadge game={getGame(o.game)} />
        <span className="font-medium">{when(o.start_at, o.end_at)}</span>
        <span className="text-sm text-gray-400">
          · {o.team}, {o.club}
        </span>
        {o.requested ? (
          <span className={`ml-auto text-xs ${o.requested === "DECLINED" ? "text-muted" : "text-amber-300"}`}>{o.requested === "DECLINED" ? "Pas retenue" : "Demande envoyée"}</span>
        ) : (
          <button className="btn-ghost ml-auto py-1 text-sm" onClick={() => setOpen(!open)} disabled={!teams.length} title={teams.length ? undefined : "Aucune de tes équipes ne joue à ce jeu"}>
            {open ? <X className="h-4 w-4" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />} {open ? "Fermer" : "Proposer une équipe"}
          </button>
        )}
      </div>
      <Details level={o.level} format={o.format} notes={o.notes} />
      {open && (
        <form
          className="grid gap-2 rounded-md border border-line bg-sunken p-3 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            await onRequest({ team_id: teamId, message, contact });
            setOpen(false);
          }}
        >
          <select className="input" value={teamId} onChange={(e) => setTeamId(Number(e.target.value))} aria-label="Ton équipe">
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <input className="input" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Contact (ex. Discord : pseudo)" maxLength={80} aria-label="Contact" />
          <input className="input sm:col-span-2" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Message (niveau, lineup…)" maxLength={300} aria-label="Message" />
          <button className="btn-primary sm:col-span-2">Envoyer la demande</button>
        </form>
      )}
    </li>
  );
}

function NewOffer({ teams, onCreated }: { teams: TeamWithPlayers[]; onCreated: () => void }) {
  const toast = useToast();
  const [teamId, setTeamId] = useState(teams[0]?.id ?? 0);
  const [start, setStart] = useState("");
  const [minutes, setMinutes] = useState(120);
  const [level, setLevel] = useState("");
  const [format, setFormat] = useState("BO1");
  const [notes, setNotes] = useState("");
  const [contact, setContact] = useState("");
  const [saving, setSaving] = useState(false);

  if (!teams.length) return <Empty>Crée d&apos;abord une équipe pour publier un créneau.</Empty>;
  return (
    <form
      className="card h-fit space-y-3 p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await api("/api/scrims", { method: "POST", json: { team_id: teamId, start_at: new Date(start).toISOString(), minutes, level, format, notes, contact } });
          toast("Créneau publié : les autres clubs le voient");
          setStart("");
          setNotes("");
          onCreated();
        } catch (err) {
          toast((err as Error).message, "error");
        } finally {
          setSaving(false);
        }
      }}
    >
      <h2 className="font-semibold">Publier un créneau</h2>
      <div>
        <label className="label" htmlFor="so-team">
          Équipe
        </label>
        <select id="so-team" className="input" value={teamId} onChange={(e) => setTeamId(Number(e.target.value))}>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({gameOfTeam(t.game).name})
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <div>
          <label className="label" htmlFor="so-start">
            Début
          </label>
          <input id="so-start" type="datetime-local" className="input" value={start} onChange={(e) => setStart(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="so-len">
            Durée
          </label>
          <select id="so-len" className="input" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {[60, 90, 120, 150, 180].map((m) => (
              <option key={m} value={m}>
                {m % 60 ? `${Math.floor(m / 60)} h 30` : `${m / 60} h`}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="so-level">
            Niveau
          </label>
          <input id="so-level" className="input" value={level} onChange={(e) => setLevel(e.target.value)} placeholder="Ex. Ascendant" maxLength={40} />
        </div>
        <div>
          <label className="label" htmlFor="so-format">
            Format
          </label>
          <input id="so-format" className="input" list="so-formats" value={format} onChange={(e) => setFormat(e.target.value)} maxLength={30} />
          <datalist id="so-formats">
            {FORMATS.map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="so-notes">
          Précisions
        </label>
        <input id="so-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Maps, serveur, règles…" maxLength={300} />
      </div>
      <div>
        <label className="label" htmlFor="so-contact">
          Contact
        </label>
        <input id="so-contact" className="input" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Ex. Discord : pseudo" maxLength={80} />
        <p className="mt-1 text-xs text-muted">Visible par les autres clubs.</p>
      </div>
      <button className="btn-primary w-full" disabled={saving || !start}>
        {saving ? "Publication…" : "Publier"}
      </button>
    </form>
  );
}
