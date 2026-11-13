import type { Metadata } from "next";
import { Suspense } from "react";
import InvitationPage from "@/components/account/InvitationPage";

export const metadata: Metadata = { title: "Invitation · Numori", robots: { index: false, follow: false } };

async function View({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <InvitationPage token={token} />;
}

/** Lien d'invitation envoyé par le propriétaire : /invitation/<jeton> */
export default function Page({ params }: PageProps<"/invitation/[token]">) {
  return (
    <Suspense>
      <View params={params} />
    </Suspense>
  );
}
