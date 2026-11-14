"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Logo from "@/components/Logo";
import { SITE_PAGES } from "@/components/site/pages";

export default function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // connecté : on propose de retourner à son espace au lieu de « Se connecter »
  const [me, setMe] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/auth/me?optional=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => setMe(x?.name ?? null))
      .catch(() => {});
  }, []);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-background">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 whitespace-nowrap text-sm lg:flex">
          {SITE_PAGES.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              className={`rounded-lg px-3 py-1.5 transition ${pathname === p.href ? "bg-raised text-white" : "text-gray-400 hover:text-white"}`}
            >
              {p.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {me ? (
            <>
              <span className="hidden max-w-40 truncate px-3 text-sm text-gray-400 sm:block" title={`Connecté : ${me}`}>
                {me}
              </span>
              <Link href="/planning" className="btn-primary whitespace-nowrap">
                Mon espace
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className="hidden whitespace-nowrap px-3 py-2 text-sm text-gray-300 hover:text-white sm:block">
                Se connecter
              </Link>
              <Link href="/login" className="btn-primary whitespace-nowrap">
                <span className="hidden sm:inline">Créer mon espace</span>
                <span className="sm:hidden">S&apos;inscrire</span>
              </Link>
            </>
          )}
          <button
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-line lg:hidden"
            onClick={() => setOpen(!open)}
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={open}
          >
            {open ? <X className="h-4 w-4" aria-hidden /> : <Menu className="h-4 w-4" aria-hidden />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-line px-4 py-3 lg:hidden">
          {[{ href: "/", label: "Accueil" }, ...SITE_PAGES, me ? { href: "/planning", label: "Mon espace" } : { href: "/login", label: "Se connecter" }].map((p) => (
            <Link
              key={p.href}
              href={p.href}
              onClick={() => setOpen(false)}
              className={`block rounded-lg px-3 py-2.5 text-sm ${pathname === p.href ? "bg-raised text-white" : "text-gray-300"}`}
            >
              {p.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
