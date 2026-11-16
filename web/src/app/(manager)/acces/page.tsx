import PageSkeleton from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import AccessPage from "@/components/account/AccessPage";

export const metadata: Metadata = { title: "Accès · Numori", robots: { index: false, follow: false } };

// rendu à chaque visite : la page arrive déjà dessinée au lieu d'attendre le JavaScript sur le téléphone
async function Dynamic() {
  await connection();
  return <AccessPage />;
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dynamic />
    </Suspense>
  );
}
