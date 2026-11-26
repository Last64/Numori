"use client";

import BrandLoader from "@/components/BrandLoader";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { DiscordMark } from "@/components/BrandMarks";

import { useCallback, useEffect, useMemo, useState } from "react";
import { trackVisit } from "@/lib/trackVisit";
import { PLAYER_TOKEN_KEY } from "@/components/AppLauncher";
import GameTheme from "@/components/GameTheme";
import { LogoMark } from "@/components/Logo";
import MyEvents from "@/components/heatmap/MyEvents";
import MyStats from "@/components/heatmap/MyStats";
import PhoneSetup from "@/components/heatmap/PhoneSetup";
import SlotGrid, { type CellChange } from "@/components/heatmap/SlotGrid";
import { useToast } from "@/components/Toast";
import { shiftWeek, slotKey, weekStartOf, type SlotStatus } from "@/lib/heatmap";
import type { PlayerEvent, PlayerStats, PlayerWeek } from "@/lib/playerPage";

type Mine = PlayerWeek;

/**
 * Page d'un joueur, sans compte : un lien signé donné par le manager (page Équipes ou Dispos).
 * Il ne permet de voir et modifier que ses propres réponses et créneaux.
 */
export default function MesDispos({
  token,
  initial,
  initialEvents,
  stats,
}: {
  token: string;
  initial: Mine | null;
  initialEvents: PlayerEvent[] | null;
  stats: PlayerStats | null;
}) {
  const toast = useToast();
  const [week, setWeek] = useState(() => weekStartOf(new Date()));
  // la semaine calculée par le serveur (heure UTC) peut différer de celle du navigateur autour de minuit dimanche
  const [data, setData] = useState<Mine | null>(() => (initial && initial.week === weekStartOf(new Date()) ? initial : null));
  const [error, setError] = useState<string | null>(null);
  const [erased, setErased] = useState(false);

  const load = useCallback(
    () =>
      fetch(`/api/me/slots?t=${encodeURIComponent(token)}&week=${week}`).then(async (res) => {
        if (res.status === 401) {
          try {
            if (localStorage.getItem(PLAYER_TOKEN_KEY) === token) localStorage.removeItem(PLAYER_TOKEN_KEY);
          } catch {}
          return setError("Ce lien n'est plus valable. Ouvre à nouveau le lien d'équipe posté par ton manager.");
        }
        if (!res.ok) return setError(`Erreur ${res.status}`);
        setData(await res.json());
        setError(null);
        // l'appli installée rouvre directement cette page
        try {
          localStorage.setItem(PLAYER_TOKEN_KEY, token);
        } catch {}
      }),
    [token, week],
  );
  useEffect(() => trackVisit("page-joueur", token), [token]);
  useEffect(() => {
    if (data?.week === week) {
      // déjà là : seulement retenir le lien pour l'appli installée
      try {
        localStorage.setItem(PLAYER_TOKEN_KEY, token);
      } catch {}
      return;
    }
    load().catch(() => setError("Le site ne répond pas."));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recharger seulement quand la semaine change
  }, [load]);

  const cells = useMemo(() => new Map((data?.slots ?? []).map((s) => [slotKey(s.day, s.slot), s.status as SlotStatus])), [data]);
  const thisWeek = weekStartOf(new Date());

  async function save(body: Record<string, unknown>) {
    const res = await fetch(`/api/me/slots?t=${encodeURIComponent(token)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ week, ...body }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error ?? `Erreur ${res.status}`);
    return json as { changed: number };
  }

  async function paint(changes: CellChange[]) {
    if (!data) return;
    const rest = data.slots.filter((s) => !changes.some((c) => c.day === s.day && c.slot === s.slot));
    const added = changes.filter((c) => c.status).map((c) => ({ player_id: data.player.id, day: c.day, slot: c.slot, status: c.status! }));
    setData({ ...data, slots: [...rest, ...added] });
    try {
      await save({ cells: changes });
    } catch (err) {
      toast(`Non enregistré : ${(err as Error).message}`, "error");
      load();
    }
  }

  if (erased)
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <div className="card max-w-sm space-y-3 p-6 text-center text-sm text-gray-300">
          <LogoMark className="mx-auto h-9 w-9" />
          <p>Tes données ont été effacées et ton club a été prévenu. Ce lien ne fonctionne plus.</p>
        </div>
      </main>
    );
  if (!data && !error) return <BrandLoader label="Ouverture de ta page" />;

  return (
    <main className="relative mx-auto w-full max-w-3xl flex-1 space-y-5 p-4 sm:p-6">
      <GameTheme game={data?.team.game} />
      <header className="flex items-center gap-3">
        <LogoMark className="h-9 w-9" />
        <div>
          <h1 className="font-display text-xl font-semibold">Mes dispos</h1>
          {data && (
            <p className="flex items-center gap-1.5 text-sm text-gray-400">
              <span className="h-2 w-2 rounded-full" style={{ background: data.team.color }} />
              {data.player.name} · {data.team.name}
            </p>
          )}
        </div>
      </header>

      {error ? (
        <div className="card space-y-3 p-6 text-center text-gray-300">
          <p>{error}</p>
          <a href="/api/auth/discord/start?mode=recover" className="btn-ghost">
            Retrouver ma page avec Discord
          </a>
        </div>
      ) : (
        data && (
          <>
          <DiscordLink token={token} linked={data.player.discord} />
          <MyEvents token={token} initial={initialEvents} />
          <PhoneSetup token={token} />
          <div className="card flex flex-wrap items-center gap-3 p-4 text-sm">
            <p className="min-w-0 flex-1 basis-56 text-gray-300">Les événements de ton équipe dans ton agenda (Google, iPhone), mis à jour tout seuls.</p>
            <a href={data.calendar.replace(/^https?:/, "webcal:")} className="btn-ghost">
              Ajouter à mon agenda
            </a>
            <button
              className="text-xs text-muted hover:text-foreground"
              onClick={() =>
                navigator.clipboard.writeText(data.calendar).then(
                  () => toast("Lien d'agenda copié (Google Agenda : Autres agendas, À partir de l'URL)"),
                  () => toast("Copie impossible", "error"),
                )
              }
            >
              Copier le lien
            </button>
          </div>
          <div className="card space-y-4 p-4 sm:p-5">
            <h2 className="font-display text-[15px]">Mes créneaux de la semaine</h2>
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn-ghost" onClick={() => setWeek(shiftWeek(week, -1))} aria-label="Semaine précédente">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-36 text-center text-sm font-semibold">{week === thisWeek ? "Cette semaine" : `Semaine du ${new Date(`${week}T00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`}</span>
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
            <SlotGrid key={week} value={cells} onPaint={paint} todayIndex={week === thisWeek ? (new Date().getDay() + 6) % 7 : undefined} />
            <p className="text-xs text-gray-500">Enregistré automatiquement. Le staff s&apos;en sert pour placer les scrims.</p>
          </div>
          <MyStats stats={stats} />
          <EraseMyData token={token} name={data.player.name} team={data.team.name} onErased={() => setErased(true)} />
          </>
        )
      )}
    </main>
  );
}

/** Le joueur efface lui-même son profil et tout ce qui va avec ; le staff est prévenu */
function EraseMyData({ token, name, team, onErased }: { token: string; name: string; team: string; onErased: () => void }) {
  const toast = useToast();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-muted">
      <a href="/joueur" className="hover:text-foreground">
        Espace joueur (toutes tes équipes)
      </a>
      <a href="/confidentialite" className="hover:text-foreground">
        Mes données
      </a>
      <button
        className="hover:text-red-300"
        onClick={async () => {
          if (!confirm(`Effacer toutes tes données (${name}, ${team}) : profil, réponses, créneaux et stats ? Tu quittes l'équipe, et c'est définitif.`)) return;
          const res = await fetch(`/api/me?t=${encodeURIComponent(token)}`, { method: "DELETE" }).catch(() => null);
          if (!res?.ok) return toast("Impossible d'effacer pour le moment, réessaie.", "error");
          try {
            if (localStorage.getItem(PLAYER_TOKEN_KEY) === token) localStorage.removeItem(PLAYER_TOKEN_KEY);
          } catch {}
          onErased();
        }}
      >
        Effacer mes données
      </button>
    </div>
  );
}

const DISCORD_RESULT: Record<string, string> = {
  ok: "Ton compte Discord est relié : le bot te mentionnera avant chaque événement.",
  annule: "Liaison Discord annulée.",
  erreur: "Discord n'a pas répondu, réessaie.",
};

/** Relier son compte Discord : le bot le mentionne avant les événements, et il pourra retrouver ce lien avec Discord */
function DiscordLink({ token, linked }: { token: string; linked: boolean }) {
  const params = useSearchParams();
  const result = params.get("discord");
  const href = `/api/auth/discord/start?mode=player&t=${encodeURIComponent(token)}`;
  if (linked && !result) return null;
  return (
    <div className="card flex flex-wrap items-center gap-3 p-4 text-sm">
      <DiscordMark className="h-5 w-5 shrink-0 text-[#8b93f8]" />
      <p className="min-w-0 flex-1 basis-56 text-gray-300">
        {result && DISCORD_RESULT[result]
          ? DISCORD_RESULT[result]
          : "Relie ton compte Discord pour être mentionné avant chaque événement. Tu pourras aussi retrouver cette page avec Discord si tu perds le lien."}
      </p>
      {!linked && (
        <a href={href} className="btn-primary">
          Relier mon Discord
        </a>
      )}
    </div>
  );
}
