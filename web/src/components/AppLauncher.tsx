"use client";

import BrandLoader from "@/components/BrandLoader";
import { useEffect } from "react";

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
  return <BrandLoader label="Ouverture de Numori" />;
}
