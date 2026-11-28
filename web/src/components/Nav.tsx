"use client";

import { CalendarDays, ChartColumn, ChartLine, ChevronDown, Clapperboard, Crosshair, Handshake, House, KeyRound, LayoutGrid, LifeBuoy, LogOut, Menu, Search, Swords, Trophy, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Logo from "@/components/Logo";
import SearchPalette from "@/components/SearchPalette";
import { api } from "@/lib/api";
import { trackVisit } from "@/lib/trackVisit";

// l'essentiel de la semaine en haut, les outils de compétition regroupés dessous
const MAIN = [
  { href: "/planning", label: "Planning", icon: CalendarDays },
  { href: "/dispos", label: "Dispos", icon: LayoutGrid },
  { href: "/equipes", label: "Équipes", icon: Users },
  { href: "/stats", label: "Stats", icon: ChartColumn },
];
const COMPETITION = [
  { href: "/scrims", label: "Scrims", icon: Handshake },
  { href: "/tournois", label: "Tournois", icon: Trophy },
  { href: "/adversaires", label: "Adversaires", icon: Swords },
  { href: "/strats", label: "Strats", icon: Crosshair },
  { href: "/vods", label: "VOD review", icon: Clapperboard },
];
const LINKS = [...MAIN, ...COMPETITION, { href: "/acces", label: "Accès" }];
const COMPETITION_KEY = "numori_nav_competition";
const noSubscribe = () => () => {};
const readCompetitionPref = () => {
  try {
    return localStorage.getItem(COMPETITION_KEY);
  } catch {
    return null;
  }
};
const writeCompetitionPref = (open: boolean) => {
  try {
    localStorage.setItem(COMPETITION_KEY, open ? "1" : "0");
  } catch {}
};

/** Prévient le menu qu'un ticket a changé (le compteur du support se met à jour) */
export const notifySupportChanged = () => window.dispatchEvent(new Event("support:changed"));

/**
 * Menu de l'espace manager : colonne à gauche sur grand écran (le contenu est décalé par globals.css),
 * barre en haut avec un menu dépliable sur mobile.
 */
export default function Nav() {
  const pathname = usePathname();
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState({ active: 0, urgent: 0 });
  const [me, setMe] = useState<{ name: string; role: string; admin?: boolean; support?: string | null } | null>(null);
  useEffect(() => {
    api<{ name: string; role: string; admin?: boolean; support?: string | null }>("/api/auth/me")
      .then(setMe)
      .catch(() => {});
  }, []);
  // suivi d'usage : la rubrique ouverte (premier morceau de l'adresse), une fois par session
  useEffect(() => {
    trackVisit(pathname.split("/")[1] ?? "");
  }, [pathname]);

  // groupe « Compétition » replié au départ ; ouvert sur une de ses pages, et retenu une fois ouvert
  const inCompetition = COMPETITION.some((l) => pathname === l.href || pathname.startsWith(l.href + "/"));
  const stored = useSyncExternalStore(noSubscribe, readCompetitionPref, () => null);
  const [toggled, setToggled] = useState<boolean | null>(null);
  const competitionOpen = toggled ?? (inCompetition || stored === "1");
  useEffect(() => {
    if (inCompetition) writeCompetitionPref(true);
  }, [inCompetition]);
  const toggleCompetition = () => {
    setToggled(!competitionOpen);
    writeCompetitionPref(!competitionOpen);
  };

  // Ctrl+K (ou Cmd+K) partout, et « / » quand on n'est pas déjà en train d'écrire
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setSearching(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // compteur du support : tickets actifs, en rouge s'il y en a d'urgents (ceux du bot arrivent sans recharger)
  const refreshCounts = useCallback(() => {
    api<{ active: number; urgent: number }>("/api/support/summary")
      .then(setCounts)
      .catch(() => {});
  }, []);
  useEffect(() => {
    refreshCounts();
    const t = setInterval(refreshCounts, 60_000);
    window.addEventListener("support:changed", refreshCounts);
    return () => {
      clearInterval(t);
      window.removeEventListener("support:changed", refreshCounts);
    };
  }, [refreshCounts]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  const item = (href: string, label: string, Icon: typeof CalendarDays, extra?: React.ReactNode) => (
    <Link
      key={href}
      href={href}
      onClick={() => setOpen(false)}
      aria-current={isActive(href) ? "page" : undefined}
      className={`relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition ${
        isActive(href) ? "bg-raised text-white" : "text-gray-400 hover:bg-raised hover:text-white"
      }`}
    >
      {isActive(href) && <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-accent" />}
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      <span className="flex-1">{label}</span>
      {extra}
    </Link>
  );

  const supportCount = counts.active > 0 && (
    <span
      className="rounded px-1.5 text-[11px] font-bold text-ink"
      style={{ background: counts.urgent ? "#e05a62" : "#5b6ee1", color: "#fff" }}
      title={`${counts.active} ticket${counts.active > 1 ? "s" : ""} actif${counts.active > 1 ? "s" : ""}${counts.urgent ? `, dont ${counts.urgent} urgent${counts.urgent > 1 ? "s" : ""}` : ""}`}
    >
      {counts.active}
    </span>
  );

  // mode support : l'éditeur du site travaille dans l'espace d'un club (bien visible, et une sortie en un clic)
  async function leaveSupport() {
    await api("/api/admin/support", { method: "DELETE" }).catch(() => {});
    window.location.href = "/admin";
  }
  const supportBanner = me?.support && (
    <div className="flex items-center gap-2 rounded-md border border-mark/50 bg-mark/10 px-3 py-2 text-xs text-gray-200">
      <span className="min-w-0 flex-1">
        Mode support · <span className="font-semibold">{me.support}</span>
      </span>
      <button type="button" onClick={leaveSupport} className="shrink-0 font-semibold text-mark hover:underline">
        Quitter
      </button>
    </div>
  );

  const panel = (
    <div className="flex h-full flex-col gap-5 overflow-y-auto p-3">
      <div className="flex items-center justify-between px-1 pt-1">
        <Logo href="/planning" />
        <button className="text-gray-400 hover:text-white lg:hidden" onClick={() => setOpen(false)} aria-label="Fermer le menu">
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>
      {supportBanner}
      <button
        onClick={() => {
          setOpen(false);
          setSearching(true);
        }}
        className="flex items-center gap-2 rounded-md border border-line bg-raised px-3 py-2 text-sm text-gray-500 transition hover:border-line-strong hover:text-gray-300"
      >
        <Search className="h-4 w-4" aria-hidden /> Rechercher
        <kbd className="ml-auto rounded border border-line px-1.5 font-mono text-[11px]">Ctrl K</kbd>
      </button>
      <nav className="space-y-0.5" aria-label="Espace manager">
        {MAIN.map((l) => item(l.href, l.label, l.icon))}
      </nav>
      <div>
        <button
          type="button"
          onClick={toggleCompetition}
          aria-expanded={competitionOpen}
          className="mb-1 flex w-full items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500 hover:text-gray-300"
        >
          Compétition
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${competitionOpen ? "" : "-rotate-90"}`} aria-hidden />
          {!competitionOpen && <span className="ml-auto font-normal normal-case tracking-normal">Scrims, VODs…</span>}
        </button>
        {competitionOpen && (
          <nav className="space-y-0.5" aria-label="Compétition">
            {COMPETITION.map((l) => item(l.href, l.label, l.icon))}
          </nav>
        )}
      </div>
      <div>
        <div className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Aide</div>
        <nav className="space-y-0.5" aria-label="Aide">
          {item("/support", "Support", LifeBuoy, supportCount)}
          {item("/acces", "Accès", KeyRound)}
          {item("/", "Accueil du site", House)}
          {me?.admin && item("/admin", "Admin", ChartLine)}
        </nav>
      </div>
      <div className="mt-auto border-t border-line pt-3">
        {me && (
          <div className="px-3 pb-2 text-sm">
            <div className="truncate font-medium text-gray-200">{me.name}</div>
            <div className="text-xs text-gray-500">{me.role === "owner" ? "Propriétaire" : "Staff"}</div>
          </div>
        )}
        <button
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-400 transition hover:bg-raised hover:text-white"
        >
          <LogOut className="h-4 w-4" aria-hidden /> Se déconnecter
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* grand écran : colonne fixe à gauche */}
      <aside className="app-sidebar fixed inset-y-0 left-0 z-40 hidden w-60 border-r border-line bg-surface lg:block">{panel}</aside>

      {/* mobile : barre du haut et menu dépliable */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-line bg-background px-3 lg:hidden">
        <button className="rounded-md p-1.5 text-gray-300 hover:bg-raised" onClick={() => setOpen(true)} aria-label="Ouvrir le menu" aria-expanded={open}>
          <Menu className="h-5 w-5" aria-hidden />
        </button>
        <Logo href="/planning" />
        <span className="ml-auto text-sm text-gray-400">{LINKS.find((l) => isActive(l.href))?.label ?? (isActive("/support") ? "Support" : "")}</span>
        <button className="rounded-md p-1.5 text-gray-300 hover:bg-raised" onClick={() => setSearching(true)} aria-label="Rechercher">
          <Search className="h-5 w-5" aria-hidden />
        </button>
      </header>
      {supportBanner && <div className="border-b border-line bg-background p-2 lg:hidden">{supportBanner}</div>}
      {open && (
        <div className="fixed inset-0 z-50 bg-black/60 lg:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-72 max-w-[85vw] border-r border-line bg-surface" onClick={(e) => e.stopPropagation()}>
            {panel}
          </aside>
        </div>
      )}

      {searching && <SearchPalette onClose={() => setSearching(false)} />}
    </>
  );
}
