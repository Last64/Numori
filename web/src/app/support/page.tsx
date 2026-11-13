import type { Metadata } from "next";
import { Suspense } from "react";
import SupportPage from "@/components/support/SupportPage";

export const metadata: Metadata = { title: "Support · Numori", robots: { index: false, follow: false } };

/** Centre de support : tickets, guides et état des services (la vue est dans l'adresse) */
export default function Page() {
  return (
    <Suspense>
      <SupportPage />
    </Suspense>
  );
}
