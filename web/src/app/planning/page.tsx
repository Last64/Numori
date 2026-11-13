import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import Planning from "@/components/Planning";

export const metadata: Metadata = { title: "Planning · Numori", robots: { index: false, follow: false } };

// le planning dépend de la date du jour : rendu à chaque visite
async function DynamicPlanning() {
  await connection();
  return <Planning />;
}

export default function Page() {
  return (
    <Suspense>
      <DynamicPlanning />
    </Suspense>
  );
}
