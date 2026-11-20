"use client";

import { useEffect } from "react";

/**
 * Pose le jeu de la page sur <html data-game="…"> : la page garde l'identité Numori, seule la couleur du jeu
 * (liseré, bandeau, badge) suit (app/themes). Sans jeu, on revient au gris neutre.
 */
export default function GameTheme({ game }: { game: string | null | undefined }) {
  useEffect(() => {
    const root = document.documentElement;
    if (game && game !== "all") root.dataset.game = game;
    else delete root.dataset.game;
    return () => {
      delete root.dataset.game;
    };
  }, [game]);
  return null;
}
