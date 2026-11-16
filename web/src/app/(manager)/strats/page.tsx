import type { Metadata } from "next";
import BoardsPage from "@/components/board/BoardsPage";

export const metadata: Metadata = { title: "Strats · Numori", robots: { index: false, follow: false } };

export default function Page() {
  return <BoardsPage />;
}
