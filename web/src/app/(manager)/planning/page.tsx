import PageSkeleton from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import Planning from "@/components/Planning";
import { managerWorkspace } from "@/lib/auth";
import { onboardingProgress } from "@/lib/onboarding";
import { ONBOARDING_HIDDEN_COOKIE } from "@/lib/onboardingCookie";
import { plain } from "@/lib/plain";

export const metadata: Metadata = { title: "Planning · Numori", robots: { index: false, follow: false } };

// le planning dépend de la date du jour : rendu à chaque visite.
// « Pour bien démarrer » est calculé ici pour arriver avec la page, au lieu d'apparaître après coup en poussant le planning vers le bas
async function DynamicPlanning() {
  await connection();
  const ws = await managerWorkspace();
  const hidden = (await cookies()).get(ONBOARDING_HIDDEN_COOKIE)?.value === "1";
  return <Planning onboarding={ws && !hidden ? plain(onboardingProgress(ws)) : null} />;
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DynamicPlanning />
    </Suspense>
  );
}
