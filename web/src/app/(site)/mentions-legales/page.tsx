import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/site/blocks";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Mentions légales · Numori",
  description: "Éditeur, contact et hébergeur de Numori.",
};

export default function LegalPage() {
  const rows: [string, React.ReactNode][] = [
    ["Éditeur", LEGAL.editor],
    ...(LEGAL.siret ? ([["SIRET", LEGAL.siret]] as [string, React.ReactNode][]) : []),
    ["Contact", LEGAL.contact],
    [
      "Hébergeur",
      <>
        {LEGAL.host.name}, {LEGAL.host.address} ({LEGAL.host.site})
      </>,
    ],
    [
      "Données personnelles",
      <Link key="c" href="/confidentialite" className="text-accent underline">
        Voir la page Confidentialité
      </Link>,
    ],
  ];
  return (
    <>
      <PageHeader title="Mentions légales" intro="Qui publie Numori et où le site est hébergé." />
      <section className="mx-auto mt-10 max-w-6xl px-4 pb-16 sm:px-6">
        <dl className="max-w-3xl divide-y divide-line border-y border-line text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr] sm:gap-4">
              <dt className="text-muted">{k}</dt>
              <dd className="text-gray-200">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 max-w-3xl text-sm text-gray-400">
          Valorant, League of Legends, Counter-Strike 2, Rocket League et Discord sont des marques de leurs propriétaires respectifs.
          Numori n&apos;est ni affilié ni soutenu par ces éditeurs ; les images de jeu affichées dans les tableaux de strat viennent de
          leurs ressources publiques.
        </p>
        <p className="mt-4 text-xs text-subtle">Mise à jour : {LEGAL.updated}</p>
      </section>
    </>
  );
}
