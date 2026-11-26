"use client";

import { ChevronLeft, ChevronRight, ExternalLink, LogOut } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { LogoMark } from "@/components/Logo";
import MyEvents from "@/components/heatmap/MyEvents";
import SlotGrid, { type CellChange } from "@/components/heatmap/SlotGrid";
import { useToast } from "@/components/Toast";
import { shiftWeek, slotKey, weekStartOf, type Slot, type SlotStatus } from "@/lib/heatmap";
import type { PlayerSpaceTeam } from "@/lib/playerSpace";
import { trackVisit } from "@/lib/trackVisit";

/**
 * Espace joueur connecté avec Discord : une carte par équipe (convocations), puis une seule grille de dispos
 * appliquée à toutes ses équipes.
 */
export default function PlayerSpace({ teams }: { teams: PlayerSpaceTeam[] }) {
  async function logout() {
    await fetch("/api/joueur/logout", { method: "POST" });
    window.location.href = "/joueur";
  }
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 p-4 sm:p-6">
      <header className="flex items-center gap-3">
        <LogoMark className="h-9 w-9" />
        <div className="flex-1">
          <h1 className="font-display text-xl font-semibold">Espace joueur</h1>
          <p className="text-sm text-gray-400">
            {teams.length ? `${teams.length} équipe${teams.length > 1 ? "s" : ""} reliée${teams.length > 1 ? "s" : ""} à ton Discord` : "Aucune équipe reliée"}
          </p>
        </div>
        <button className="btn-ghost py-1.5 text-xs" onClick={logout}>
          <LogOut className="h-3.5 w-3.5" aria-hidden /> Se déconnecter
        </button>
      </header>

      {teams.length === 0 ? (
        <div className="card space-y-2 p-5 text-sm text-gray-300">
          <p>Ce compte Discord n&apos;est inscrit dans aucune équipe pour l&apos;instant.</p>
          <p className="text-gray-400">
            Ouvre le lien d&apos;équipe posté par ton manager, choisis ton pseudo, puis « Relier mon Discord » sur ta page. Ou demande à ton manager d&apos;ajouter ton
            identifiant Discord dans le roster.
          </p>
        </div>
      ) : (
        <>
          {teams.map((t) => (
            <section key={t.playerId} className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 border-l-2 pl-3" style={{ borderColor: t.team.color }}>
                <h2 className="font-semibold">{t.team.name}</h2>
                <span className="text-sm text-gray-400">
                  {t.club} · {t.name}
                  {t.sub ? " (remplaçant)" : ""}
                </span>
                <a href={`/mes-dispos?t=${encodeURIComponent(t.token)}`} className="ml-auto flex items-center gap-1 text-xs text-muted hover:text-foreground">
                  Page de l&apos;équipe <ExternalLink className="h-3 w-3" aria-hidden />
                </a>
              </div>
              <MyEvents token={t.token} initial={t.events} />
            </section>
          ))}
          <SharedDispos teams={teams.length} />
        </>
      )}
    </main>
  );
}

/** Une seule grille pour toutes les équipes : chaque modification est appliquée à chacune */
function SharedDispos({ teams }: { teams: number }) {
  const toast = useToast();
  const thisWeek = weekStartOf(new Date());
  const [week, setWeek] = useState(thisWeek);
  const [slots, setSlots] = useState<Slot[] | null>(null);

  const load = useCallback(
    () =>
      fetch(`/api/joueur/slots?week=${week}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Erreur ${r.status}`))))
        .then((x: { slots: Slot[] }) => setSlots(x.slots))
        .catch(() => toast("Impossible de charger tes dispos", "error")),
    [week, toast],
  );
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => trackVisit("espace-joueur"), []);

  const cells = useMemo(() => new Map((slots ?? []).map((s) => [slotKey(s.day, s.slot), s.status as SlotStatus])), [slots]);

  async function save(body: Record<string, unknown>) {
    const res = await fetch("/api/joueur/slots", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ week, ...body }) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error ?? `Erreur ${res.status}`);
    return json as { changed: number };
  }

  async function paint(changes: CellChange[]) {
    if (!slots) return;
    const rest = slots.filter((s) => !changes.some((c) => c.day === s.day && c.slot === s.slot));
    const added = changes.filter((c) => c.status).map((c) => ({ player_id: 0, day: c.day, slot: c.slot, status: c.status! }) as Slot);
    setSlots([...rest, ...added]);
    try {
      await save({ cells: changes });
    } catch (err) {
      toast(`Non enregistré : ${(err as Error).message}`, "error");
      load();
    }
  }

  return (
    <section className="card space-y-4 p-4 sm:p-5">
      <div>
        <h2 className="font-semibold">Mes dispos de la semaine</h2>
        <p className="text-sm text-gray-400">{teams > 1 ? `Une seule grille pour tes ${teams} équipes : chaque case est enregistrée pour toutes.` : "Le staff s'en sert pour placer les scrims."}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-ghost" onClick={() => setWeek(shiftWeek(week, -1))} aria-label="Semaine précédente">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="min-w-36 text-center text-sm font-semibold">
          {week === thisWeek ? "Cette semaine" : `Semaine du ${new Date(`${week}T00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`}
        </span>
        <button className="btn-ghost" onClick={() => setWeek(shiftWeek(week, 1))} aria-label="Semaine suivante">
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          className="btn-ghost ml-auto py-1.5"
          onClick={async () => {
            try {
              const { changed } = await save({ copyPrevious: true });
              toast(changed ? `${changed} créneau(x) repris` : "Rien à reprendre de la semaine dernière", changed ? "success" : "info");
              load();
            } catch (err) {
              toast((err as Error).message, "error");
            }
          }}
        >
          Comme la semaine dernière
        </button>
      </div>
      {slots ? (
        <SlotGrid key={week} value={cells} onPaint={paint} todayIndex={week === thisWeek ? (new Date().getDay() + 6) % 7 : undefined} />
      ) : (
        <p className="py-8 text-center text-sm text-gray-500">Chargement…</p>
      )}
      <p className="text-xs text-gray-500">Enregistré automatiquement.</p>
    </section>
  );
}
