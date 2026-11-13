import type { Metadata } from "next";

export const metadata: Metadata = { title: "Connexion · Numori", robots: { index: false, follow: false } };

export default function Layout({ children }: LayoutProps<"/login">) {
  return children;
}
