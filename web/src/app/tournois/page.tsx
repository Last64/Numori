import type { Metadata } from "next";
import TournamentsPage from "@/components/tournament/TournamentsPage";

export const metadata: Metadata = { title: "Tournois · Numori", robots: { index: false, follow: false } };

export default function Page() {
  return <TournamentsPage />;
}
