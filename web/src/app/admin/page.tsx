import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import LaunchLoader from "@/components/LaunchLoader";
import Logo from "@/components/Logo";
import Link from "next/link";
import { SupportButton } from "@/components/admin/AdminActions";
import { adminActions } from "@/lib/admin";
import { getSession } from "@/lib/auth";
import { errorsSince, recentErrors, type ErrorRow } from "@/lib/errors";
import { fixState } from "@/lib/fixedErrors";
import { isSiteAdmin, usageReport, type UsageReport } from "@/lib/usage";

// titre neutre : la page ne doit pas trahir son existence à quelqu'un qui n'y a pas accès
export const metadata: Metadata = { title: "Numori", robots: { index: false, follow: false } };

/** Suivi d'usage de la bêta : réservé à l'éditeur du site (NUMORI_ADMIN_EMAILS), invisible pour tous les autres */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="relative flex-1">
          <LaunchLoader label="Chargement du suivi" />
        </main>
      }
    >
      <Admin />
    </Suspense>
  );
}

async function Admin() {
  await connection();
  if (!isSiteAdmin(await getSession())) notFound();
  return <Report report={usageReport()} errors={recentErrors(40)} errors7={errorsSince(7).filter((e) => { const f = fixState(e); return !f || f.back; }).length} actions={adminActions(20)} />;
}

const PAGES: Record<string, string> = {
  planning: "Planning",
  dispos: "Dispos",
  equipes: "Équipes",
  stats: "Stats",
  scrims: "Scrims",
  tournois: "Tournois",
  adversaires: "Adversaires",
  strats: "Strats",
  matchs: "Pages de match",
  support: "Support",
  acces: "Accès",
  "page-joueur": "Page joueur (lien d'équipe)",
  "espace-joueur": "Espace joueur (Discord)",
};

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }) : "—";
const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", timeZone: "Europe/Paris" });

function Tile({ label, value, hint }: { label: string; value: number | string; hint: string }) {
  return (
    <div className="rounded-md border border-line bg-surface p-4">
      <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-gray-500">{label}</div>
      <div className="mt-1 font-mono text-2xl tabular-nums">{value}</div>
      <div className="mt-0.5 text-xs text-gray-500">{hint}</div>
    </div>
  );
}

function Report({
  report,
  errors,
  errors7,
  actions,
}: {
  report: UsageReport;
  errors: ErrorRow[];
  errors7: number;
  actions: ReturnType<typeof adminActions>;
}) {
  const { totals, clubs, logins, pages, days } = report;
  const maxDay = Math.max(1, ...days.map((d) => d.staff + d.players));
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 p-4 sm:p-6">
      <header className="flex flex-wrap items-center gap-4">
        <Logo href="/planning" />
        <div>
          <h1 className="font-display text-[22px]">Suivi d&apos;usage</h1>
          <p className="text-sm text-gray-400">Réservé à l&apos;éditeur du site. Connexions et actions, sans adresse IP ni appareil, gardées 13 mois.</p>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Tile label="Clubs actifs" value={`${totals.activeClubs}/${totals.clubs}`} hint="7 derniers jours" />
        <Tile label="Connexions staff" value={totals.logins} hint="7 derniers jours" />
        <Tile label="Joueurs actifs" value={totals.activePlayers} hint="ont ouvert leur page ou répondu, 7 j" />
        <Tile label="Réponses" value={totals.answers} hint="aux convocations, 7 j" />
        <Tile label="Rappels du bot" value={totals.reminders} hint="30 derniers jours" />
        <Tile label="Erreurs à corriger" value={errors7} hint="serveur et pages, 7 derniers jours" />
      </section>

      <section className="card overflow-hidden">
        <h2 className="border-b border-line px-4 py-3 font-display text-[15px]">Clubs</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-gray-500">
                <th className="px-4 py-2 font-semibold">Club</th>
                <th className="px-2 py-2 text-right font-semibold">Équipes</th>
                <th className="px-2 py-2 text-right font-semibold">Joueurs</th>
                <th className="px-2 py-2 text-right font-semibold">Avec Discord</th>
                <th className="px-2 py-2 text-right font-semibold">Staff</th>
                <th className="px-2 py-2 text-right font-semibold">Événements 30 j</th>
                <th className="px-2 py-2 text-right font-semibold" title="Réponses des joueurs convoqués aux événements des 30 derniers jours">
                  Taux de réponse
                </th>
                <th className="px-2 py-2 text-right font-semibold">Joueurs actifs 7 j</th>
                <th className="px-2 py-2 font-semibold">Dernier passage staff</th>
                <th className="px-4 py-2 font-semibold">Dernière action joueur</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {clubs.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-2.5">
                    <Link href={`/admin/clubs/${c.id}`} className="font-medium text-accent hover:underline">
                      {c.name}
                    </Link>
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      créé le {new Date(c.createdAt).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}
                      <SupportButton ws={c.id} name={c.name} className="text-xs text-gray-400 underline-offset-2 hover:text-foreground hover:underline" />
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">{c.teams}</td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">{c.players}</td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">{c.discord}</td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">{c.staff}</td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">{c.events30}</td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                    {c.responseRate === null ? (
                      <span className="text-gray-500">—</span>
                    ) : (
                      <span style={{ color: c.responseRate >= 80 ? "var(--ok)" : c.responseRate >= 50 ? "var(--warn)" : "var(--danger)" }}>{c.responseRate} %</span>
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">{c.players7}</td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-gray-400">{when(c.lastStaff)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-gray-400">{when(c.lastPlayer)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="border-b border-line px-4 py-3 font-display text-[15px]">Qui se connecte</h2>
          {logins.length === 0 ? (
            <p className="p-4 text-sm text-gray-500">Aucune connexion enregistrée pour l&apos;instant.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {logins.map((l, i) => (
                <li key={i} className="flex items-center gap-3 px-4 py-2">
                  <span className="w-28 shrink-0 font-mono text-xs tabular-nums text-gray-400">{when(l.at)}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {l.site ? "Accès de secours" : (l.name ?? "Compte supprimé")}
                    {l.email && <span className="text-gray-500"> · {l.email}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-gray-400">{l.club ?? "—"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section className="card">
            <h2 className="border-b border-line px-4 py-3 font-display text-[15px]">Pages ouvertes, 30 jours</h2>
            {pages.length === 0 ? (
              <p className="p-4 text-sm text-gray-500">Rien d&apos;enregistré pour l&apos;instant.</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {pages.map((p) => (
                  <li key={p.page} className="flex items-center gap-3 px-4 py-2">
                    <span className="flex-1">{PAGES[p.page] ?? p.page}</span>
                    <span className="font-mono text-xs tabular-nums text-gray-400">
                      {p.visits} vue{p.visits > 1 ? "s" : ""} · {p.people} pers.
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-4">
            <h2 className="font-display text-[15px]">Activité, 14 jours</h2>
            <p className="mt-1 flex gap-4 text-xs text-gray-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-accent" /> staff
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-brand-violet" /> joueurs
              </span>
            </p>
            {days.length === 0 ? (
              <p className="mt-3 text-sm text-gray-500">Rien d&apos;enregistré pour l&apos;instant.</p>
            ) : (
              <ul className="mt-3 space-y-1.5">
                {days.map((d) => (
                  <li key={d.day} className="flex items-center gap-3 text-xs">
                    <span className="w-16 shrink-0 text-gray-400">{day(d.day)}</span>
                    <span className="flex h-3 flex-1 overflow-hidden rounded-xs bg-sunken">
                      <span className="h-full bg-accent" style={{ width: `${(d.staff / maxDay) * 100}%` }} />
                      <span className="h-full bg-brand-violet" style={{ width: `${(d.players / maxDay) * 100}%` }} />
                    </span>
                    <span className="w-14 shrink-0 text-right font-mono tabular-nums text-gray-400">
                      {d.staff}/{d.players}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <section className="card">
        <h2 className="border-b border-line px-4 py-3 font-display text-[15px]">Erreurs</h2>
        {errors.length === 0 ? (
          <p className="p-4 text-sm text-gray-500">Aucune erreur enregistrée.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {errors.map((e) => {
              const fixed = fixState(e);
              return (
              <li key={e.id} className={`px-4 py-2 ${fixed && !fixed.back ? "opacity-60" : ""}`}>
                <div className="flex flex-wrap items-center gap-x-3">
                  <span className="w-28 shrink-0 font-mono text-xs tabular-nums text-gray-400">{when(e.at)}</span>
                  <span
                    className="rounded-xs px-1.5 text-[10px] font-semibold uppercase tracking-wider"
                    style={{ background: e.kind === "server" ? "var(--danger-bg, rgba(224,90,98,.16))" : "rgba(224,164,58,.16)", color: e.kind === "server" ? "var(--danger)" : "var(--warn)" }}
                  >
                    {e.kind === "server" ? "serveur" : "page"}
                  </span>
                  <span className="font-mono text-xs text-gray-300">{e.path ?? "—"}</span>
                  {fixed && (
                    <span className={`rounded-xs px-1.5 text-[11px] font-medium ${fixed.back ? "bg-danger/15 text-danger" : "bg-ok/15 text-ok"}`}>
                      {fixed.back ? `Revenue après la correction du ${when(fixed.fix.fixedAt)}` : `Corrigée le ${when(fixed.fix.fixedAt)}`}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 break-words text-gray-200">{e.message}</div>
                {(e.detail || e.digest) && (
                  <div className="text-xs text-gray-500">
                    {e.detail}
                    {e.digest && ` · digest ${e.digest}`}
                  </div>
                )}
                {fixed && (
                  <div className="mt-1 text-xs text-gray-400">
                    {fixed.fix.note} <span className="font-mono text-gray-500">{fixed.fix.commit}</span>
                  </div>
                )}
              </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card">
        <h2 className="border-b border-line px-4 py-3 font-display text-[15px]">Tes actions (mode support et corrections)</h2>
        {actions.length === 0 ? (
          <p className="p-4 text-sm text-gray-500">Aucune pour l&apos;instant.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {actions.map((a, i) => (
              <li key={i} className="flex items-center gap-3 px-4 py-2">
                <span className="w-28 shrink-0 font-mono text-xs tabular-nums text-gray-400">{when(a.at)}</span>
                <span className="w-36 shrink-0 truncate">{a.club}</span>
                <span className="min-w-0 flex-1 truncate text-gray-400">{a.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
