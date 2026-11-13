"use client";

import { useEffect } from "react";

/**
 * Applique la DA d'un jeu à toute la page : couleurs, police des titres et motif de fond
 * (variables [data-game] de globals.css posées sur <html>). Sans jeu, on revient au style de la marque.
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
