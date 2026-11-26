"use client";

import { useEffect } from "react";
import Logo from "@/components/Logo";
import { reportError } from "@/lib/reportError";

/** Une page a planté : message clair, nouvel essai, et l'erreur part au journal de la page /admin */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const e = error as { message?: string; digest?: string } | null;
    reportError(e?.message || String(error), { digest: e?.digest, source: "affichage" });
  }, [error]);
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 p-6">
      <Logo />
      <div>
        <h1 className="font-display text-3xl">Un problème est survenu</h1>
        <p className="mt-3 text-gray-400">Cette page n&apos;a pas pu s&apos;afficher. L&apos;erreur a été signalée ; tu peux réessayer tout de suite.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-primary px-4 py-2.5" onClick={() => retry()}>
          Réessayer
        </button>
        <a href="/planning" className="btn-ghost px-4 py-2.5">
          Ouvrir le planning
        </a>
      </div>
    </main>
  );
}
