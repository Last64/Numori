"use client";

import { Activity, BookOpen, Inbox, Plus, type LucideIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Nav from "@/components/Nav";
import ResourcesPanel from "@/components/support/ResourcesPanel";
import StatusPanel from "@/components/support/StatusPanel";
import { NewTicketForm, TicketsInbox } from "@/components/support/TicketsPanel";
import { useToast } from "@/components/Toast";

type View = "tickets" | "nouveau" | "guides" | "statut";

const VIEWS: { id: View; label: string; icon: LucideIcon; intro: string }[] = [
  { id: "tickets", label: "Tickets", icon: Inbox, intro: "Demandes du staff et des joueurs, celles envoyées depuis Discord comprises." },
  { id: "nouveau", label: "Nouveau ticket", icon: Plus, intro: "Bug, urgence roster, litige de scrim ou idée pour le site." },
  { id: "guides", label: "Guides et modèles", icon: BookOpen, intro: "Protocoles de club et modèles de message à copier. Le règlement officiel d'un tournoi passe toujours avant." },
  { id: "statut", label: "État des services", icon: Activity, intro: "Le site, le bot et les services de jeu dont dépend le planning." },
];

/**
 * Centre de support : une colonne de navigation et la vue choisie.
 * L'adresse garde la vue et le ticket ouvert (/support?vue=guides, /support?ticket=12) : on peut les partager.
 */
export default function SupportPage() {
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const view = (VIEWS.find((v) => v.id === params.get("vue"))?.id ?? "tickets") as View;
  const ticket = Number(params.get("ticket")) || null;

  const go = (next: { vue?: View; ticket?: number | null }) => {
    const sp = new URLSearchParams();
    if (next.vue && next.vue !== "tickets") sp.set("vue", next.vue);
    if (next.ticket) sp.set("ticket", String(next.ticket));
    router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false });
  };
  const current = VIEWS.find((v) => v.id === view)!;

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-semibold">Support</h1>
            <nav className="-mx-1 mt-4 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:px-0" aria-label="Support">
              {VIEWS.map((v) => (
                <button
                  key={v.id}
                  onClick={() => go({ vue: v.id })}
                  aria-current={view === v.id ? "page" : undefined}
                  className={`relative flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm transition ${
                    view === v.id ? "bg-raised font-medium text-white" : "text-gray-400 hover:bg-raised hover:text-white"
                  }`}
                >
                  {view === v.id && <span className="absolute inset-y-1.5 left-0 hidden w-0.5 rounded-full bg-accent lg:block" />}
                  <v.icon className="h-4 w-4 shrink-0" aria-hidden /> {v.label}
                </button>
              ))}
            </nav>
          </div>

          <section aria-labelledby="support-title" className="min-w-0">
            <div className="mb-4">
              <h2 id="support-title" className="text-lg font-semibold">
                {current.label}
              </h2>
              <p className="text-sm text-gray-400">{current.intro}</p>
            </div>
            {view === "tickets" && <TicketsInbox selected={ticket} onSelect={(id) => go({ ticket: id })} onNew={() => go({ vue: "nouveau" })} />}
            {view === "nouveau" && (
              <NewTicketForm
                onCancel={() => go({})}
                onCreated={(t) => {
                  toast(`Ticket #${t.id} créé`);
                  go({ ticket: t.id });
                }}
              />
            )}
            {view === "guides" && <ResourcesPanel />}
            {view === "statut" && <StatusPanel />}
          </section>
        </div>
      </main>
    </>
  );
}
