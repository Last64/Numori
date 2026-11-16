import Link from "next/link";

/** Le logo : un N blanc à la diagonale jaune sur un carré bleu (même dessin que lib/logo.ts) */
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
      <rect x="0.5" y="0.5" width="27" height="27" rx="6" fill="#5b6ee1" />
      <path d="M8.6 8H11.1L19.4 20H16.9z" fill="#f2b544" />
      <rect x="7.5" y="7" width="3.6" height="14" rx="1" fill="#ffffff" />
      <rect x="16.9" y="7" width="3.6" height="14" rx="1" fill="#ffffff" />
    </svg>
  );
}

/** `compact` : seulement l'icône sur les petits écrans */
export default function Logo({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    // pas de préchargement : celui de l'accueil tirerait sa grande capture sur chaque page de l'appli
    <Link href={href} prefetch={false} className="flex shrink-0 items-center gap-2.5" aria-label="Numori, accueil">
      <LogoMark />
      <span className={`${compact ? "hidden sm:inline" : ""} whitespace-nowrap text-[15px] font-semibold tracking-tight sm:text-base`}>Numori</span>
    </Link>
  );
}
