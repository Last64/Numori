import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";

export const metadata: Metadata = { title: "Page introuvable · Numori", robots: { index: false } };

/** Adresse inconnue, ou événement, tableau ou match supprimé */
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 p-6">
      <Logo />
      <div>
        <p className="font-mono text-sm text-gray-500">404</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Page introuvable</h1>
        <p className="mt-3 text-gray-400">
          Le lien est peut-être mal copié, ou l&apos;événement, le tableau ou le match a été supprimé.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/planning" className="btn-primary px-4 py-2.5">
          Ouvrir le planning
        </Link>
        <Link href="/" className="btn-ghost px-4 py-2.5">
          Accueil
        </Link>
      </div>
    </main>
  );
}
