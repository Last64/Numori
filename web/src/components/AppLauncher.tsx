"use client";

import { useEffect } from "react";
import { LogoMark } from "@/components/Logo";

export const PLAYER_TOKEN_KEY = "numori_player_link";

/**
 * Un joueur qui a déjà ouvert son lien perso retrouve sa page ; sinon on va vers l'espace staff
 * (qui renvoie à la connexion si besoin).
 */
export default function AppLauncher() {
  useEffect(() => {
    let token: string | null = null;
    try {
      token = localStorage.getItem(PLAYER_TOKEN_KEY);
    } catch {}
    window.location.replace(token ? `/mes-dispos?t=${encodeURIComponent(token)}` : "/planning");
  }, []);
  return (
    <main className="flex flex-1 items-center justify-center">
      <LogoMark className="h-10 w-10 animate-pulse" />
    </main>
  );
}
