import type { Metadata } from "next";
import { Suspense } from "react";
import AccessPage from "@/components/account/AccessPage";

export const metadata: Metadata = { title: "Accès · Numori", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense>
      <AccessPage />
    </Suspense>
  );
}
