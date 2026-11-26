import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { FixButton, SupportButton } from "@/components/admin/AdminActions";
import LaunchLoader from "@/components/LaunchLoader";
import { adminSession, clubDetail, type ClubDetail } from "@/lib/admin";
import { EVENT_TYPE_INFO } from "@/lib/labels";
import type { EventType } from "@/lib/constants";

// titre neutre : la page ne doit pas trahir son existence
export const metadata: Metadata = { title: "Numori", robots: { index: false, follow: false } };

/** Fiche d'un club pour l'éditeur du site : équipes, joueurs, staff, prochains événements, activité, corrections rapides */
export default function Page({ params }: PageProps<"/admin/clubs/[id]">) {
  return (
    <Suspense
      fallback={
        <main className="relative flex-1">
          <LaunchLoader label="Chargement du club" />
        </main>
      }
    >
      <Club params={params} />
    </Suspense>
  );
}

async function Club({ params }: { params: PageProps<"/admin/clubs/[id]">["params"] }) {
  await connection();
  if (!(await adminSession())) notFound();
  const club = clubDetail(Number((await params).id));
  if (!club) notFound();
  return <Detail club={club} />;
}

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }) : "jamais";

const ACTIONS: Record<string, string> = {
  login: "Connexion",
  visit: "Page ouverte",
  answer: "Réponse",
  slots: "Créneaux remplis",
  event: "Événement(s) créé(s)",
  reminder: "Rappel du bot",
  support: "Mode support",
  fix: "Correction",
};
const ANSWERS: Record<string, string> = { YES: "disponible", MAYBE: "incertain", NO: "absent", SUB: "remplaçant" };

function rateColor(r: number) {
  return r >= 80 ? "var(--ok)" : r >= 50 ? "var(--warn)" : "var(--danger)";
}

function Detail({ club }: { club: ClubDetail }) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6">
      <Link href="/admin" className="text-sm text-gray-400 hover:text-foreground">
        Retour au suivi d&apos;usage
      </Link>
      <header className="flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h1 className="font-display text-[22px]">{club.name}</h1>
          <p className="text-sm text-gray-400">
            Créé le {new Date(club.createdAt).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}
            {club.guild && ` · serveur Discord ${club.guild}`}
            {club.publicSlug && ` · page publique /club/${club.publicSlug}`}
          </p>
        </div>
        <SupportButton ws={club.id} name={club.name} className="btn-primary" />
      </header>

      <section className="space-y-3">
        <h2 className="font-display text-[15px]">Équipes</h2>
        {club.teams.length === 0 && <p className="text-sm text-gray-500">Aucune équipe.</p>}
        <div className="grid gap-4 lg:grid-cols-2">
          {club.teams.map((t) => (
            <div key={t.id} className="card overflow-hidden" style={{ borderLeft: `3px solid ${t.color}` }}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-4 py-3">
                <span className="font-semibold">{t.name}</span>
                <span className="text-xs text-gray-500">{t.game ?? "sans jeu"}</span>
                <span className="text-xs text-gray-500">
                  Discord : {t.channel ? "salon relié" : "pas de salon"}
                  {t.webhook ? ", annonces" : ""}
                </span>
                <span className="ml-auto flex gap-3">
                  <FixButton action="team-link" id={t.id} label="Nouveau lien d'équipe" question={`Remplacer le lien d'équipe de « ${t.name} » ? L'ancien lien ne marchera plus.`} />
                  {t.channel && <FixButton action="team-discord" id={t.id} label="Délier le salon" question={`Délier le salon Discord de « ${t.name} » ? Le bot n'y postera plus de rappels.`} />}
                </span>
              </div>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider text-gray-500">
                    <th className="px-4 py-2 font-semibold">Joueur</th>
                    <th className="px-2 py-2 font-semibold">Discord</th>
                    <th className="px-2 py-2 text-right font-semibold" title="Réponses aux convocations des 30 derniers jours">
                      Réponses 30 j
                    </th>
                    <th className="px-2 py-2 font-semibold">Vu</th>
                    <th className="px-4 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {t.players.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2">
                        {p.name}
                        {p.sub && <span className="ml-1.5 text-[10px] font-bold text-violet">SUB</span>}
                      </td>
                      <td className="px-2 py-2 text-xs text-gray-400">{p.discord ? "relié" : "—"}</td>
                      <td className="px-2 py-2 text-right font-mono text-xs tabular-nums">
                        {p.rate === null ? (
                          <span className="text-gray-500">—</span>
                        ) : (
                          <span style={{ color: rateColor(p.rate) }} title={`sur ${p.convened} convocation${p.convened > 1 ? "s" : ""}`}>
                            {p.rate} %
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 text-xs text-gray-400">{when(p.lastSeen)}</td>
                      <td className="px-4 py-2 text-right">
                        <FixButton action="delete-player" id={p.id} label="Retirer" question={`Retirer « ${p.name} » de « ${t.name} » ? Ses réponses, créneaux et stats sont effacés.`} />
                      </td>
                    </tr>
                  ))}
                  {t.players.length === 0 && (
                    <tr>
                      <td className="px-4 py-2 text-xs text-gray-500" colSpan={5}>
                        Aucun joueur.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="border-b border-line px-4 py-3 font-display text-[15px]">Staff</h2>
          <ul className="divide-y divide-line text-sm">
            {club.staff.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{u.name}</span>
                  <span className="text-gray-500"> · {u.email}</span>
                  <span className="block text-xs text-gray-500">
                    {u.role === "owner" ? "Propriétaire" : "Staff"} · {u.methods.join(", ") || "sans moyen de connexion"} · dernière connexion {when(u.lastLogin)}
                  </span>
                </span>
                <FixButton action="password-link" id={u.id} label="Lien mot de passe" question={`Créer un lien pour que ${u.name} choisisse un nouveau mot de passe ? Ses autres appareils seront déconnectés quand il l'utilisera.`} />
                <FixButton action="delete-user" id={u.id} label="Supprimer" question={`Supprimer le compte de ${u.name} (${u.email}) ? Il n'aura plus accès au club.`} />
              </li>
            ))}
            {club.staff.length === 0 && <li className="px-4 py-2.5 text-gray-500">Aucun compte (accès de secours seulement).</li>}
          </ul>
        </section>

        <section className="card">
          <h2 className="border-b border-line px-4 py-3 font-display text-[15px]">Prochains événements</h2>
          <ul className="divide-y divide-line text-sm">
            {club.upcoming.map((e) => {
              const info = EVENT_TYPE_INFO[e.type as EventType];
              return (
                <li key={e.id} className="flex items-center gap-3 px-4 py-2" style={{ borderLeft: `3px solid ${info?.color ?? "var(--line)"}` }}>
                  <span className="w-28 shrink-0 font-mono text-xs tabular-nums text-gray-400">{when(e.start)}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {e.title} <span className="text-gray-500">· {e.team}</span>
                  </span>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-gray-400" title="Réponses / convoqués">
                    {e.answers}/{e.convened}
                  </span>
                </li>
              );
            })}
            {club.upcoming.length === 0 && <li className="px-4 py-2.5 text-gray-500">Rien de prévu.</li>}
          </ul>
        </section>
      </div>

      <section className="card">
        <h2 className="border-b border-line px-4 py-3 font-display text-[15px]">Activité récente</h2>
        <ul className="divide-y divide-line text-sm">
          {club.activity.map((a, i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-2">
              <span className="w-28 shrink-0 font-mono text-xs tabular-nums text-gray-400">{when(a.at)}</span>
              <span className="w-40 shrink-0 truncate">{a.actor === "admin" ? `${a.who} (éditeur)` : a.who}</span>
              <span className="min-w-0 flex-1 truncate text-gray-400">
                {ACTIONS[a.action] ?? a.action}
                {a.detail && ` · ${a.action === "answer" ? (ANSWERS[a.detail] ?? a.detail) : a.detail}`}
              </span>
            </li>
          ))}
          {club.activity.length === 0 && <li className="px-4 py-2.5 text-gray-500">Rien d&apos;enregistré pour l&apos;instant.</li>}
        </ul>
      </section>
    </main>
  );
}
