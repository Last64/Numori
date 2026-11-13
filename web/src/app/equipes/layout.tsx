import type { Metadata } from "next";

export const metadata: Metadata = { title: "Équipes · Numori", robots: { index: false, follow: false } };

export default function Layout({ children }: LayoutProps<"/equipes">) {
  return children;
}
