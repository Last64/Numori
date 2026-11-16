import { Suspense } from "react";
import Nav from "@/components/Nav";

/**
 * Cadre de l'espace manager : le menu est posé une fois ici et reste en place d'une page à l'autre ;
 * seul le contenu change (avec un emplacement pendant qu'il arrive, voir PageSkeleton).
 * Le menu lit l'adresse de la page : sur les pages à identifiant (match, strat, tournoi), il arrive avec la page,
 * d'où un emplacement de même taille pour que rien ne bouge.
 */
export default function ManagerLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Suspense
        fallback={
          <>
            <aside className="app-sidebar fixed inset-y-0 left-0 z-40 hidden w-60 border-r border-line bg-surface lg:block" />
            <div className="sticky top-0 z-40 h-14 border-b border-line bg-background lg:hidden" />
          </>
        }
      >
        <Nav />
      </Suspense>
      {children}
    </>
  );
}
