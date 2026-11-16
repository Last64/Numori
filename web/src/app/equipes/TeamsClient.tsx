"use client";

import { Check, Copy, CopyPlus, Link2, Plus, Trash2, UserPlus, Users, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useId, useState } from "react";
import { GameBadge } from "@/components/GameSelect";
import Nav from "@/components/Nav";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import type { Player } from "@/lib/db";
import { GAMES, gameOfTeam, getGame } from "@/lib/games";
import type { TeamWithPlayers } from "@/lib/queries";

const COLORS = ["#d0595f", "#cf9440", "#84cc16", "#4f9e72", "#06b6d4", "#3b82f6", "#6366f1", "#a855f7", "#ec4899", "#94a3b8"];
const PLAYABLE = GAMES.filter((g) => g.id !== "global");

/** Nombre de titulaires attendu pour le jeu (Rocket League : 3 en général) */
const rosterTarget = (game: string | null) => {
  const size = gameOfTeam(game).rosterSize;
  return typeof size === "number" ? size : size ? 3 : null;
};

/**
 * Équipes : la liste à gauche, l'équipe choisie (ou la création) à droite. /equipes?equipe=3 ouvre une équipe.
 * `initial` : les équipes envoyées par le serveur avec la page (null si la session n'a pas pu être lue : chargées ensuite).
 */
export default function TeamsClient({ initial }: { initial: TeamWithPlayers[] | null }) {
  return (
    <Suspense>
      <TeamsPage initial={initial} />
    </Suspense>
  );
}

function TeamsPage({ initial }: { initial: TeamWithPlayers[] | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [teams, setTeams] = useState<TeamWithPlayers[] | null>(initial);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api<TeamWithPlayers[]>("/api/teams").then(setTeams), []);
  useEffect(() => {
    if (initial) return;
    api<TeamWithPlayers[]>("/api/teams")
      .then(setTeams)
      .catch((err) => setError((err as Error).message));
  }, [initial]);

  // ancienne adresse depuis la recherche : /equipes#team-3
  useEffect(() => {
    const m = window.location.hash.match(/^#team-(\d+)$/);
    if (m) router.replace(`${pathname}?equipe=${m[1]}`);
  }, [pathname, router]);

  const creating = params.get("nouvelle") === "1" || (teams !== null && teams.length === 0);
  const selectedId = Number(params.get("equipe")) || teams?.[0]?.id;
  const selected = teams?.find((t) => t.id === selectedId) ?? teams?.[0];
  const duplicateOf = teams?.find((t) => t.id === Number(params.get("depuis")));
  const justCreated = params.get("creee") === "1";
  const open = (id: number | "new", extra = "") => router.replace(id === "new" ? `${pathname}?nouvelle=1${extra}` : `${pathname}?equipe=${id}${extra}`, { scroll: false });

  async function run(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
      await load();
      return true;
    } catch (err) {
      setError((err as Error).message);
      return false;
    }
  }

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
        {params.get("discord") && DISCORD_MESSAGES[params.get("discord")!] && (
          <p className="mb-5 rounded-lg border border-line bg-surface p-4 text-sm text-gray-300">{DISCORD_MESSAGES[params.get("discord")!]}</p>
        )}
        {params.get("bienvenue") === "1" && (
          <p className="mb-5 rounded-lg border border-line bg-surface p-4 text-sm text-gray-300">
            Ton espace est créé. Commence par ta première équipe et son roster, puis ajoute le bot à ton serveur Discord. La liste « Pour bien démarrer » du planning te guide pour la suite. Tu peux inviter ton staff et renommer ton club depuis Accès.
          </p>
        )}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <div className="min-w-0">
            <div className="flex items-center justify-between">
              <h1 className="font-display text-2xl font-semibold">Équipes</h1>
              <button className="btn-primary px-2.5 py-1.5" onClick={() => open("new")}>
                <Plus className="h-4 w-4" aria-hidden /> Nouvelle
              </button>
            </div>
            <ul className="mt-4 space-y-1">
              {!teams && !error && <li className="text-sm text-gray-500">Chargement…</li>}
              {teams?.map((t) => {
                const starters = t.players.filter((p) => !p.is_sub).length;
                const target = rosterTarget(t.game);
                const active = !creating && selected?.id === t.id;
                return (
                  <li key={t.id}>
                    <button
                      onClick={() => open(t.id)}
                      aria-current={active ? "true" : undefined}
                      className={`flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left transition ${active ? "border-line-strong bg-raised" : "border-transparent hover:bg-raised"}`}
                    >
                      <span className="h-8 w-1.5 shrink-0 rounded-sm" style={{ background: t.color }} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{t.name}</span>
                        <span className="block text-xs text-gray-500">
                          {gameOfTeam(t.game).name} · {starters}
                          {target ? `/${target}` : ""} titulaires
                        </span>
                      </span>
                      {target && starters < target && <span className="h-2 w-2 rounded-full bg-amber-400" title="Roster incomplet" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="min-w-0">
            {error && <p className="mb-4 rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
            {creating ? (
              <NewTeam
                key={teams ? `ready-${duplicateOf?.id ?? 0}` : "loading"}
                used={teams?.map((t) => t.color.toLowerCase()) ?? []}
                from={duplicateOf}
                onCancel={teams?.length ? () => open(duplicateOf?.id ?? selected?.id ?? teams[0].id) : undefined}
                onCreated={async (id) => {
                  await load();
                  open(id, "&creee=1");
                }}
              />
            ) : justCreated && selected ? (
              <TeamReady key={selected.id} team={selected} run={run} onDone={() => open(selected.id)} />
            ) : (
              selected && (
                <TeamDetail key={selected.id} team={selected} run={run} onDeleted={() => router.replace(pathname)} onDuplicate={() => open("new", `&depuis=${selected.id}`)} />
              )
            )}
          </div>
        </div>
      </main>
    </>
  );
}

type RosterRow = { key: number; name: string; role: string; is_sub: boolean; discord_id: string; riot_id: string };
let rowKey = 0;
const emptyRow = (is_sub = false): RosterRow => ({ key: ++rowKey, name: "", role: "", is_sub, discord_id: "", riot_id: "" });
const MAX_PLAYERS = 20;

/** Création guidée : nom, jeu, couleur et roster en lignes, envoyés en une seule fois. `from` : équipe à dupliquer */
function NewTeam({ used, from, onCancel, onCreated }: { used: string[]; from?: TeamWithPlayers; onCancel?: () => void; onCreated: (id: number) => void }) {
  const toast = useToast();
  const [name, setName] = useState(from ? `${from.name} (copie)` : "");
  const [gameId, setGameId] = useState(from ? gameOfTeam(from.game).id : PLAYABLE[0].id);
  // une couleur qu'aucune équipe n'a encore, pour les distinguer sur le planning
  const [color, setColor] = useState(() => COLORS.find((c) => !used.includes(c)) ?? COLORS[used.length % COLORS.length]);
  const [rows, setRows] = useState<RosterRow[]>(() =>
    from?.players.length
      ? [...from.players]
          .sort((a, b) => a.is_sub - b.is_sub)
          .map((p) => ({ key: ++rowKey, name: p.name, role: p.role ?? "", is_sub: !!p.is_sub, discord_id: p.discord_id ?? "", riot_id: p.riot_id ?? "" }))
      : Array.from({ length: rosterTarget(PLAYABLE[0].name) ?? 5 }, () => emptyRow()),
  );
  const [paste, setPaste] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const game = getGame(gameId);
  const filled = rows.filter((r) => r.name.trim());
  const names = filled.map((r) => r.name.trim().toLowerCase());
  const duplicate = names.find((n, i) => names.indexOf(n) !== i);

  const update = (key: number, patch: Partial<RosterRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  function pickGame(id: string) {
    setGameId(id);
    // tant que le roster est vide, le nombre de lignes suit le jeu
    if (!rows.some((r) => r.name.trim())) setRows(Array.from({ length: rosterTarget(getGame(id).name) ?? 5 }, () => emptyRow()));
  }

  function importPaste() {
    const parsed = parseRoster(paste ?? "", game.roles).filter((p) => !names.includes(p.name.toLowerCase()));
    const next = [...filled, ...parsed.map((p) => ({ key: ++rowKey, ...p }))].slice(0, MAX_PLAYERS);
    setRows(next.length ? next : [emptyRow()]);
    setPaste(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const players = filled.map((r) => ({ name: r.name.trim(), role: r.role.trim(), is_sub: r.is_sub, discord_id: r.discord_id, riot_id: r.riot_id }));
      const team = await api<TeamWithPlayers>("/api/teams", { method: "POST", json: { name, game: game.name, color, players } });
      toast(`${team.name} créée${players.length ? ` avec ${players.length} joueur${players.length > 1 ? "s" : ""}` : ""}`);
      onCreated(team.id);
    } catch (err) {
      toast((err as Error).message, "error");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="card max-w-3xl space-y-6 p-5">
      <div>
        <h2 className="text-lg font-semibold">{from ? `Dupliquer ${from.name}` : "Nouvelle équipe"}</h2>
        <p className="text-sm text-gray-400">
          {from ? "Même jeu et même roster de départ. Le planning n'est pas copié." : "Le jeu choisit les rôles proposés, les maps et les stats suivies."}
        </p>
      </div>

      <div>
        <label className="label" htmlFor="team-name">
          Nom
        </label>
        <input id="team-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Nova Academy" maxLength={60} required autoFocus />
      </div>

      <fieldset>
        <legend className="label">Jeu</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PLAYABLE.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={gameId === g.id}
              onClick={() => pickGame(g.id)}
              className={`flex items-center gap-2 rounded-lg border p-3 text-left text-sm transition ${gameId === g.id ? "border-line-strong bg-raised" : "border-line hover:border-line-strong"}`}
              style={gameId === g.id ? { borderColor: g.color } : undefined}
            >
              <GameBadge game={g} />
              <span className="font-medium">{g.name}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">Couleur sur le planning</legend>
        <ColorPicker value={color} onChange={setColor} />
      </fieldset>

      <fieldset>
        <div className="flex items-baseline gap-2">
          <legend className="label flex-1">Joueurs (optionnel)</legend>
          <button type="button" className="text-xs text-accent hover:underline" onClick={() => setPaste(paste === null ? "" : null)}>
            {paste === null ? "Coller une liste" : "Fermer"}
          </button>
        </div>
        {paste !== null && (
          <div className="mb-3 rounded-md border border-line bg-sunken p-3">
            <textarea
              className="input min-h-24 font-mono text-sm"
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              aria-label="Liste de joueurs"
              autoFocus
              placeholder={`Un joueur par ligne : pseudo, rôle\nKairo, ${game.roles[0]}\nSora, ${game.roles[1] ?? game.roles[0]}\nIlan, remplaçant`}
            />
            <div className="mt-2 flex justify-end">
              <button type="button" className="btn-ghost py-1.5" onClick={importPaste} disabled={!parseRoster(paste, game.roles).length}>
                Ajouter ces joueurs
              </button>
            </div>
          </div>
        )}
        <ul className="space-y-2">
          {rows.map((r, i) => {
            const known = !r.role || game.roles.includes(r.role);
            return (
              <li key={r.key} className="flex items-center gap-2">
                <input
                  className="input min-w-0 flex-1"
                  value={r.name}
                  onChange={(e) => update(r.key, { name: e.target.value })}
                  placeholder={`Joueur ${i + 1}`}
                  aria-label={`Pseudo du joueur ${i + 1}`}
                  maxLength={40}
                />
                <select className="input w-36 shrink-0 sm:w-44" value={r.role} onChange={(e) => update(r.key, { role: e.target.value })} aria-label={`Rôle du joueur ${i + 1}`}>
                  <option value="">Rôle</option>
                  {!known && <option value={r.role}>{r.role}</option>}
                  {game.roles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
                <label className="flex shrink-0 items-center gap-1.5 text-xs text-gray-400">
                  <input type="checkbox" checked={r.is_sub} onChange={(e) => update(r.key, { is_sub: e.target.checked })} className="accent-[#5b6ee1]" />
                  <span className="hidden sm:inline">Remplaçant</span>
                  <span className="sm:hidden">Remp.</span>
                </label>
                <button
                  type="button"
                  className="shrink-0 rounded-md p-1.5 text-gray-500 hover:bg-raised hover:text-red-400"
                  aria-label={`Retirer la ligne ${i + 1}`}
                  onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [emptyRow()]))}
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-2 flex items-center gap-3">
          <button type="button" className="btn-ghost py-1.5" onClick={() => setRows((rs) => [...rs, emptyRow(rs.filter((r) => !r.is_sub).length >= (rosterTarget(game.name) ?? Infinity))])} disabled={rows.length >= MAX_PLAYERS}>
            <UserPlus className="h-4 w-4" aria-hidden /> Joueur
          </button>
          <span className="text-xs text-muted">
            {filled.filter((r) => !r.is_sub).length} titulaire{filled.filter((r) => !r.is_sub).length > 1 ? "s" : ""}, {filled.filter((r) => r.is_sub).length} remplaçant
            {filled.filter((r) => r.is_sub).length > 1 ? "s" : ""}
          </span>
        </div>
        {duplicate && <p className="mt-2 text-xs text-red-400">Deux joueurs ont le même pseudo.</p>}
      </fieldset>

      <div className="flex gap-2 border-t border-line pt-4">
        {onCancel && (
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Annuler
          </button>
        )}
        <button className="btn-primary ml-auto" disabled={saving || !name.trim() || !!duplicate}>
          {saving ? "Création…" : "Créer l'équipe"}
        </button>
      </div>
    </form>
  );
}

/** « Kairo, Duelist » / « Ilan, remplaçant » / « Sora » ; doublons ignorés */
function parseRoster(text: string, roles: readonly string[]) {
  const seen = new Set<string>();
  return text
    .split(/\r?\n/)
    .map((l) => l.split(/[,;\t]/).map((x) => x.trim()))
    .filter(([n]) => n && !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()))
    .slice(0, MAX_PLAYERS)
    .map(([n, ...rest]) => {
      const isSub = rest.some((r) => /^(remplaçant|remplacant|sub)$/i.test(r));
      const role = rest.find((r) => r && !/^(remplaçant|remplacant|sub)$/i.test(r)) ?? "";
      return { name: n.slice(0, 40), role: roles.find((x) => x.toLowerCase() === role.toLowerCase()) ?? role.slice(0, 30), is_sub: isSub, discord_id: "", riot_id: "" };
    });
}

/** Le message avec le lien d'équipe, à poster (et épingler) dans le salon Discord de l'équipe */
async function copyTeamLinkMessage(teamId: number, teamName: string) {
  const { url } = await api<{ url: string }>(`/api/teams/${teamId}/join-link`);
  const text = [
    `Planning de ${teamName} sur Numori`,
    "Clique sur le lien et choisis ton pseudo : tu arrives sur ta page pour répondre aux convocations et remplir tes dispos de la semaine. Pas de compte à créer.",
    url,
  ].join("\n");
  await navigator.clipboard.writeText(text);
  return url;
}

/** Lien d'équipe dans la fiche : l'afficher, copier le message, ou le changer s'il a fuité */
function TeamLink({ team }: { team: TeamWithPlayers }) {
  const toast = useToast();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    api<{ url: string }>(`/api/teams/${team.id}/join-link`)
      .then((x) => setUrl(x.url))
      .catch(() => {});
  }, [team.id]);
  return (
    <div className="space-y-2">
      <span className="label">Lien d&apos;équipe</span>
      <div className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-sunken px-3 py-2 text-sm">
        <span className="min-w-0 flex-1 truncate font-mono text-xs">{url ?? "…"}</span>
        <button
          className="btn-ghost py-1 text-xs"
          onClick={() =>
            copyTeamLinkMessage(team.id, team.name).then(
              () => toast("Message copié : colle-le dans le salon de l'équipe"),
              (err) => toast((err as Error).message, "error"),
            )
          }
        >
          <Copy className="h-3.5 w-3.5" aria-hidden /> Copier le message
        </button>
        <button
          className="text-xs text-muted hover:text-foreground"
          onClick={async () => {
            if (!confirm("Changer le lien d'équipe ? L'ancien ne marchera plus ; les joueurs gardent leur page.")) return;
            try {
              setUrl((await api<{ url: string }>(`/api/teams/${team.id}/join-link`, { method: "POST" })).url);
              toast("Nouveau lien d'équipe");
            } catch (err) {
              toast((err as Error).message, "error");
            }
          }}
        >
          Changer le lien
        </button>
      </div>
      <p className="text-xs text-muted">Poste-le une fois dans le salon : chaque joueur choisit son pseudo et arrive sur sa page. Les nouveaux joueurs utilisent le même lien.</p>
    </div>
  );
}

/** Juste après la création : le salon des rappels et le message pour les joueurs, puis l'équipe */
function TeamReady({ team, run, onDone }: { team: TeamWithPlayers; run: (fn: () => Promise<unknown>) => Promise<boolean>; onDone: () => void }) {
  const toast = useToast();
  const [channel, setChannel] = useState(team.discord_channel_id ?? "");
  const [copied, setCopied] = useState(false);
  return (
    <section className="card max-w-3xl space-y-5 p-5">
      <div>
        <h2 className="text-lg font-semibold">{team.name} est créée</h2>
        <p className="text-sm text-gray-400">Deux choses à régler pour que les joueurs soient prévenus. Tu pourras y revenir plus tard depuis la fiche de l&apos;équipe.</p>
      </div>

      <div className="rounded-md border border-line p-4">
        <h3 className="font-medium">1. Le salon des rappels</h3>
        <p className="mb-3 text-sm text-gray-400">Avant chaque événement, le bot y ping les joueurs convoqués.</p>
        <ChannelPicker value={channel} onChange={setChannel} />
        {channel !== (team.discord_channel_id ?? "") && (
          <div className="mt-3 flex justify-end">
            <button
              className="btn-primary"
              onClick={async () => {
                if (await run(() => api(`/api/teams/${team.id}`, { method: "PATCH", json: { discord_channel_id: channel } }))) toast("Salon enregistré");
              }}
            >
              Enregistrer le salon
            </button>
          </div>
        )}
      </div>

      <div className="rounded-md border border-line p-4">
        <h3 className="font-medium">2. Le lien d&apos;équipe</h3>
        <p className="mb-3 text-sm text-gray-400">
          Un seul lien à poster dans le salon : chaque joueur choisit son pseudo et arrive sur sa page pour répondre et donner ses dispos.
        </p>
        <button
          className="btn-ghost"
          onClick={async () => {
            try {
              await copyTeamLinkMessage(team.id, team.name);
              setCopied(true);
              toast("Message copié : colle-le dans le salon de l'équipe");
            } catch (err) {
              toast((err as Error).message, "error");
            }
          }}
        >
          {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />} Copier le message avec le lien
        </button>
      </div>

      <div className="flex justify-end border-t border-line pt-4">
        <button className="btn-primary" onClick={onDone}>
          Voir l&apos;équipe
        </button>
      </div>
    </section>
  );
}

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Couleur">
      {COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value.toLowerCase() === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className="flex h-7 w-7 items-center justify-center rounded-md"
          style={{ background: c }}
        >
          {value.toLowerCase() === c && <Check className="h-4 w-4 text-ink" aria-hidden strokeWidth={3} />}
        </button>
      ))}
      <label className="ml-1 flex cursor-pointer items-center gap-2 text-xs text-gray-400">
        <input type="color" className="h-7 w-9 cursor-pointer rounded border border-line bg-transparent" value={value} onChange={(e) => onChange(e.target.value)} />
        Autre
      </label>
    </div>
  );
}

function Section({ title, text, children, aside }: { title: string; text?: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="card p-5">
      <div className="mb-4 flex flex-wrap items-start gap-2">
        <div className="flex-1">
          <h3 className="font-semibold">{title}</h3>
          {text && <p className="text-sm text-gray-400">{text}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function TeamDetail({
  team,
  run,
  onDeleted,
  onDuplicate,
}: {
  team: TeamWithPlayers;
  run: (fn: () => Promise<unknown>) => Promise<boolean>;
  onDeleted: () => void;
  onDuplicate: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState(team.name);
  const [game, setGame] = useState(team.game ?? "");
  const [color, setColor] = useState(team.color);
  const [channel, setChannel] = useState(team.discord_channel_id ?? "");
  const [webhook, setWebhook] = useState(team.discord_webhook ?? "");
  const infoDirty = name !== team.name || game !== (team.game ?? "") || color !== team.color;
  const discordDirty = channel !== (team.discord_channel_id ?? "") || webhook !== (team.discord_webhook ?? "");
  const g = gameOfTeam(team.game);
  const valorant = g.id === "valorant";
  const starters = team.players.filter((p) => !p.is_sub);
  const subs = team.players.filter((p) => p.is_sub);
  const target = rosterTarget(team.game);

  const save = async (json: Record<string, unknown>) => {
    if (await run(() => api(`/api/teams/${team.id}`, { method: "PATCH", json }))) toast("Enregistré");
  };

  return (
    <div className="space-y-5" data-game={g.id}>
      <header className="flex flex-wrap items-center gap-3">
        <span className="h-10 w-2 rounded-sm" style={{ background: team.color }} />
        <div className="flex-1">
          <h2 className="text-xl font-semibold">{team.name}</h2>
          <p className="flex items-center gap-2 text-sm text-gray-400">
            <GameBadge game={g} /> {g.name}
          </p>
        </div>
        <a href="/planning" className="btn-ghost py-1.5">
          Planning
        </a>
        <a href="/dispos" className="btn-ghost py-1.5">
          Dispos
        </a>
        <button className="btn-ghost py-1.5" onClick={onDuplicate} title="Même jeu et même roster de départ">
          <CopyPlus className="h-4 w-4" aria-hidden /> Dupliquer
        </button>
      </header>

      <Section
        title="Roster"
        text={`${starters.length}${target ? ` sur ${target}` : ""} titulaires, ${subs.length} remplaçant${subs.length > 1 ? "s" : ""}. Avec le lien d'équipe, chaque joueur ouvre sa page sans compte.`}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            {target && starters.length < target ? (
              <span className="rounded-md bg-amber-400/10 px-2 py-1 text-xs font-medium text-amber-300">
                Il manque {target - starters.length} titulaire{target - starters.length > 1 ? "s" : ""}
              </span>
            ) : null}
            <button
              className="btn-ghost py-1.5 text-xs"
              title="Un message avec le lien d'équipe, à coller dans le salon Discord de l'équipe"
              onClick={async () => {
                try {
                  await copyTeamLinkMessage(team.id, team.name);
                  toast("Message copié : colle-le dans le salon de l'équipe");
                } catch (err) {
                  toast((err as Error).message, "error");
                }
              }}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden /> Lien pour les joueurs
            </button>
          </div>
        }
      >
        {team.players.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line p-4 text-center text-sm text-gray-500">
            <Users className="mx-auto mb-1 h-5 w-5" aria-hidden />
            Aucun joueur pour l&apos;instant.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-gray-500">
                  <th className="pb-2 font-semibold">Joueur</th>
                  <th className="pb-2 font-semibold">Rôle</th>
                  <th className="pb-2 font-semibold">Statut</th>
                  {valorant && <th className="pb-2 font-semibold">Riot ID</th>}
                  <th className="pb-2 font-semibold">Discord</th>
                  <th className="pb-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...starters, ...subs].map((p) => (
                  <PlayerRow key={p.id} player={p} roles={g.roles} riot={valorant} run={run} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <NewPlayerForm roles={g.roles} riot={valorant} onAdd={(p) => run(() => api(`/api/teams/${team.id}/players`, { method: "POST", json: p }))} />
        {valorant && team.players.length > 0 && !team.players.some((p) => p.riot_id) && (
          <p className="mt-3 text-xs text-amber-300/90">Ajoute le Riot ID (pseudo#tag) des joueurs pour que les stats Valorant s&apos;importent après les matchs.</p>
        )}
      </Section>

      <Section title="Informations">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="t-name">
              Nom
            </label>
            <input id="t-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="t-game">
              Jeu
            </label>
            <GameInput id="t-game" value={game} onChange={setGame} />
          </div>
        </div>
        <div className="mt-4">
          <span className="label">Couleur</span>
          <ColorPicker value={color} onChange={setColor} />
        </div>
        <div className="mt-4 flex justify-end">
          <button className="btn-primary" disabled={!infoDirty || !name.trim()} onClick={() => save({ name, game, color })}>
            Enregistrer
          </button>
        </div>
      </Section>

      <Section
        title="Discord"
        text="Avant chaque événement, le bot ping les joueurs convoqués dans ce salon (heure, adversaire, maps). Le webhook sert aux annonces et aux appels aux remplaçants envoyés depuis le site."
        aside={
          <div className="flex gap-1.5 text-xs">
            <Chip ok={!!team.discord_channel_id}>Salon</Chip>
            <Chip ok={!!team.discord_webhook}>Webhook</Chip>
          </div>
        }
      >
        <div className="space-y-4">
          <TeamLink team={team} />
          <ChannelPicker value={channel} onChange={setChannel} />
          <div>
            <label className="label" htmlFor="t-webhook">
              Webhook
            </label>
            <input
              id="t-webhook"
              className="input font-mono text-xs"
              value={webhook}
              onChange={(e) => setWebhook(e.target.value)}
              placeholder="https://discord.com/api/webhooks/... (Paramètres du salon, Intégrations, Webhooks)"
            />
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button className="btn-primary" disabled={!discordDirty} onClick={() => save({ discord_channel_id: channel, discord_webhook: webhook })}>
            Enregistrer
          </button>
        </div>
      </Section>

      <section className="flex flex-wrap items-center gap-3 rounded-lg border border-red-500/25 p-4">
        <div className="flex-1 text-sm">
          <div className="font-medium">Supprimer l&apos;équipe</div>
          <div className="text-gray-400">Ses joueurs et tous ses événements sont supprimés aussi.</div>
        </div>
        <button
          className="btn-ghost text-red-300"
          onClick={async () => {
            if (!confirm(`Supprimer ${team.name} et tout son planning ?`)) return;
            if (await run(() => api(`/api/teams/${team.id}`, { method: "DELETE" }))) onDeleted();
          }}
        >
          <Trash2 className="h-4 w-4" aria-hidden /> Supprimer
        </button>
      </section>
    </div>
  );
}

function Chip({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span className={`flex items-center gap-1 rounded-md px-2 py-1 ${ok ? "bg-green-500/10 text-green-300" : "bg-raised text-gray-500"}`}>
      {ok ? <Check className="h-3 w-3" aria-hidden /> : <X className="h-3 w-3" aria-hidden />} {children}
    </span>
  );
}

const initials = (name: string) => name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase() || "?";

function PlayerRow({ player, roles, riot, run }: { player: Player; roles: readonly string[]; riot: boolean; run: (fn: () => Promise<unknown>) => Promise<boolean> }) {
  const toast = useToast();
  const listId = useId();
  const [role, setRole] = useState(player.role ?? "");
  const [riotId, setRiotId] = useState(player.riot_id ?? "");
  const [discordId, setDiscordId] = useState(player.discord_id ?? "");
  const patch = (json: Record<string, unknown>) => run(() => api(`/api/players/${player.id}`, { method: "PATCH", json }));

  /** le joueur ouvre ce lien sans compte : il répond aux événements et remplit sa grille de la semaine */
  async function copyLink() {
    try {
      const { url } = await api<{ url: string }>(`/api/players/${player.id}/dispo-link`);
      await navigator.clipboard.writeText(url);
      toast(`Lien de ${player.name} copié, envoie-le lui (valable 90 jours)`);
    } catch (err) {
      toast((err as Error).message, "error");
    }
  }

  return (
    <tr>
      <td className="py-2 pr-3">
        <span className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-raised text-[11px] font-bold text-gray-300">{initials(player.name)}</span>
          <span className="font-medium">{player.name}</span>
        </span>
      </td>
      <td className="py-2 pr-3">
        <input
          className="input w-32 px-2 py-1 text-sm"
          list={listId}
          value={role}
          aria-label={`Rôle de ${player.name}`}
          onChange={(e) => setRole(e.target.value)}
          onBlur={() => role.trim() !== (player.role ?? "") && patch({ role: role.trim() })}
        />
        <datalist id={listId}>
          {roles.map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
      </td>
      <td className="py-2 pr-3">
        <button
          className={`rounded-md px-2 py-1 text-xs font-semibold transition ${player.is_sub ? "bg-violet/15 text-violet" : "bg-raised text-gray-300"}`}
          title="Cliquer pour changer"
          onClick={() => patch({ is_sub: !player.is_sub })}
        >
          {player.is_sub ? "Remplaçant" : "Titulaire"}
        </button>
      </td>
      {riot && (
        <td className="py-2 pr-3">
          <input
            className={`input w-36 px-2 py-1 font-mono text-xs ${player.riot_id ? "" : "border-dashed border-amber-400/40"}`}
            placeholder="Pseudo#TAG"
            value={riotId}
            aria-label={`Riot ID de ${player.name}`}
            onChange={(e) => setRiotId(e.target.value)}
            onBlur={() => riotId.trim() !== (player.riot_id ?? "") && patch({ riot_id: riotId.trim() })}
          />
        </td>
      )}
      <td className="py-2 pr-3">
        <input
          className={`input w-44 px-2 py-1 font-mono text-xs ${player.discord_id ? "" : "border-dashed"}`}
          placeholder="ID Discord"
          inputMode="numeric"
          title="Pour qu'il reçoive un ping avant les événements : sur Discord, Paramètres, Avancés, Mode développeur ; puis clic droit sur le joueur, Copier l'identifiant"
          value={discordId}
          aria-label={`ID Discord de ${player.name}`}
          onChange={(e) => setDiscordId(e.target.value.replace(/\D/g, ""))}
          onBlur={() => discordId !== (player.discord_id ?? "") && patch({ discord_id: discordId })}
        />
      </td>
      <td className="py-2 text-right">
        <span className="inline-flex gap-1">
          <button className="rounded-md p-1.5 text-gray-400 hover:bg-raised hover:text-white" title="Copier son lien perso" aria-label={`Copier le lien de ${player.name}`} onClick={copyLink}>
            <Link2 className="h-4 w-4" aria-hidden />
          </button>
          <button
            className="rounded-md p-1.5 text-gray-500 hover:bg-raised hover:text-red-400"
            aria-label={`Retirer ${player.name}`}
            onClick={() => confirm(`Retirer ${player.name} ?`) && run(() => api(`/api/players/${player.id}`, { method: "DELETE" }))}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </span>
      </td>
    </tr>
  );
}

function NewPlayerForm({
  roles,
  riot,
  onAdd,
}: {
  roles: readonly string[];
  riot: boolean;
  onAdd: (p: { name: string; role: string; discord_id: string; is_sub: boolean; riot_id: string }) => Promise<boolean>;
}) {
  const listId = useId();
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [riotId, setRiotId] = useState("");
  const [isSub, setIsSub] = useState(false);
  return (
    <form
      className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await onAdd({ name: name.trim(), role: role.trim(), discord_id: "", is_sub: isSub, riot_id: riotId.trim() })) {
          setName("");
          setRole("");
          setRiotId("");
        }
      }}
    >
      <div className="min-w-36 flex-1">
        <label className="label" htmlFor={`${listId}-name`}>
          Ajouter un joueur
        </label>
        <input id={`${listId}-name`} className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Pseudo" />
      </div>
      <div className="w-36">
        <input className="input" list={listId} value={role} onChange={(e) => setRole(e.target.value)} placeholder="Rôle" aria-label="Rôle" />
        <datalist id={listId}>
          {roles.map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
      </div>
      {riot && <input className="input w-40 font-mono text-xs" value={riotId} onChange={(e) => setRiotId(e.target.value)} placeholder="Riot ID" aria-label="Riot ID" />}
      <label className="flex h-9 items-center gap-2 text-xs text-gray-400">
        <input type="checkbox" checked={isSub} onChange={(e) => setIsSub(e.target.checked)} className="accent-[#5b6ee1]" />
        Remplaçant
      </label>
      <button className="btn-ghost" disabled={!name.trim()}>
        <UserPlus className="h-4 w-4" aria-hidden /> Ajouter
      </button>
    </form>
  );
}

/** Liste des jeux connus ; une ancienne valeur libre reste proposée */
function GameInput({ id, value, onChange }: { id?: string; value: string; onChange: (v: string) => void }) {
  const known = GAMES.some((g) => g.name === value);
  return (
    <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {GAMES.map((g) => (
        <option key={g.id} value={g.name}>
          {g.name}
        </option>
      ))}
      {!known && value && (
        <option value={value}>
          {value} (reconnu : {gameOfTeam(value).name})
        </option>
      )}
    </select>
  );
}

const DISCORD_MESSAGES: Record<string, string> = {
  ok: "Le bot Numori est sur ton serveur. Choisis maintenant le salon des rappels de chaque équipe, dans la partie Discord de l'équipe.",
  annule: "Ajout du bot annulé.",
  erreur: "Discord n'a pas confirmé l'ajout du bot. Réessaie.",
};

type DiscordSetup = { addUrl: string | null; guild: { name: string; present: boolean } | null; channels: { id: string; name: string; category: string | null }[] };

/**
 * Salon de l'équipe : on ajoute d'abord le bot au serveur Discord du club (Discord fait choisir le serveur),
 * puis on choisit le salon dans la liste. Plus besoin du mode développeur ni de copier des identifiants.
 */
function ChannelPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [setup, setSetup] = useState<DiscordSetup | null>(null);
  useEffect(() => {
    api<DiscordSetup>("/api/discord/invite")
      .then(setSetup)
      .catch(() => {});
  }, []);
  if (!setup) return <p className="text-sm text-muted">Chargement de Discord…</p>;
  if (!setup.guild || !setup.guild.present) {
    return (
      <div className="rounded-md border border-line bg-sunken p-3 text-sm">
        <p className="text-gray-300">
          {setup.guild ? `Le bot n'est plus sur le serveur « ${setup.guild.name} ».` : "Pour que le bot ping tes joueurs, ajoute-le d'abord au serveur Discord de ton club."}
        </p>
        {setup.addUrl ? (
          <a href={setup.addUrl} className="btn-primary mt-3">
            Ajouter le bot à mon serveur
          </a>
        ) : (
          <p className="mt-2 text-muted">La connexion Discord n&apos;est pas configurée sur ce site.</p>
        )}
      </div>
    );
  }
  const known = setup.channels.some((c) => c.id === value);
  return (
    <div>
      <label className="label" htmlFor="t-channel">
        Salon des rappels
      </label>
      <select id="t-channel" className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Aucun salon</option>
        {value && !known && <option value={value}>Salon actuel (introuvable sur ce serveur)</option>}
        {setup.channels.map((c) => (
          <option key={c.id} value={c.id}>
            {c.category ? `${c.category} / ` : ""}#{c.name}
          </option>
        ))}
      </select>
      <p className="mt-1.5 text-xs text-muted">
        Serveur : {setup.guild.name}.{" "}
        {setup.addUrl && (
          <a href={setup.addUrl} className="text-accent underline">
            Changer de serveur
          </a>
        )}
      </p>
    </div>
  );
}
