import Link from "next/link";

/** Une grille de planning avec un créneau pris, à la couleur d'accent */
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
      <rect x="0.5" y="0.5" width="27" height="27" rx="6" fill="#1e222b" stroke="#323844" />
      <rect x="6" y="6" width="4.5" height="4.5" rx="1" fill="#3a404d" />
      <rect x="11.75" y="6" width="4.5" height="4.5" rx="1" fill="#3a404d" />
      <rect x="17.5" y="6" width="4.5" height="4.5" rx="1" fill="#3a404d" />
      <rect x="6" y="11.75" width="4.5" height="4.5" rx="1" fill="#3a404d" />
      <rect x="11.75" y="11.75" width="10.25" height="4.5" rx="1" fill="#5b6ee1" />
      <rect x="6" y="17.5" width="4.5" height="4.5" rx="1" fill="#3a404d" />
      <rect x="11.75" y="17.5" width="4.5" height="4.5" rx="1" fill="#3a404d" />
      <rect x="17.5" y="17.5" width="4.5" height="4.5" rx="1" fill="#3a404d" />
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
