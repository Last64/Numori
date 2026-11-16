import PageSkeleton from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import DisposPage from "@/components/pages/DisposPage";

export const metadata: Metadata = { title: "Dispos · Numori", robots: { index: false, follow: false } };

// la page dépend de la date du jour : rendu à chaque visite
async function Dynamic() {
  await connection();
  return <DisposPage />;
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dynamic />
    </Suspense>
  );
}
