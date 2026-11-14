import Link from "next/link";
import Logo from "@/components/Logo";
import { SITE_PAGES } from "@/components/site/pages";

/** En-tête d'une page du site */
export function PageHeader({ title, intro }: { title: React.ReactNode; intro: string }) {
  return (
    <section className="border-b border-line">
      <div className="mx-auto max-w-6xl px-4 pb-10 pt-14 sm:px-6 sm:pt-20">
        <h1 className="max-w-3xl font-display text-4xl font-semibold leading-none tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-4 max-w-2xl text-gray-400">{intro}</p>
      </div>
    </section>
  );
}

export function SectionTitle({ title, text }: { title: string; text?: string }) {
  return (
    <div>
      <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
      {text && <p className="mt-2 max-w-2xl text-sm text-gray-400">{text}</p>}
    </div>
  );
}

/** Lien vers le planning en bas des pages */
export function CtaBand({ text = "Crée une équipe, ajoute le prochain scrim et relie le salon Discord." }: { text?: string }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="flex flex-col gap-4 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-gray-300">{text}</p>
        <Link href="/login" className="btn-primary shrink-0 px-4 py-2.5">
          Créer mon espace
        </Link>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-[1fr_auto_auto] sm:px-6">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-xs text-gray-500">Planning des équipes esport, avec un bot Discord.</p>
        </div>
        <div>
          <div className="label">Le site</div>
          <ul className="space-y-2 text-gray-400">
            {[{ href: "/", label: "Accueil" }, ...SITE_PAGES, { href: "/confidentialite", label: "Confidentialité" }, { href: "/conditions", label: "Conditions" }, { href: "/mentions-legales", label: "Mentions légales" }].map((p) => (
              <li key={p.href}>
                <Link href={p.href} className="hover:text-white">
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="label">Espace manager</div>
          <ul className="space-y-2 text-gray-400">
            <li>
              <Link href="/login" className="hover:text-white">
                Se connecter
              </Link>
            </li>
            <li>
              <Link href="/planning" className="hover:text-white">
                Planning
              </Link>
            </li>
            <li>
              <Link href="/equipes" className="hover:text-white">
                Équipes
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
