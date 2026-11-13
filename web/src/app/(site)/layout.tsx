import SiteHeader from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/blocks";

/** Pages publiques : accueil, fonctionnalités, bot Discord, FAQ */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="relative flex flex-1 flex-col overflow-x-clip">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
