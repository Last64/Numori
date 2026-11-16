/**
 * Logo de Numori : un N blanc à la diagonale jaune sur un carré bleu (choisi le 16 novembre 2026).
 * Un seul dessin, utilisé par le site (Logo.tsx), l'icône d'onglet (app/icon.svg), l'icône de l'appli et l'image de partage.
 */
export const LOGO_COLORS = { background: "#5b6ee1", letter: "#ffffff", diagonal: "#f2b544" } as const;

/** Le dessin en SVG (viewBox 28 × 28) ; `square` : sans coins arrondis, pour les icônes que le téléphone découpe lui-même */
export function logoSvg({ square = false }: { square?: boolean } = {}) {
  const { background, letter, diagonal } = LOGO_COLORS;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28"><rect x="${square ? 0 : 0.5}" y="${square ? 0 : 0.5}" width="${square ? 28 : 27}" height="${square ? 28 : 27}" rx="${square ? 0 : 6}" fill="${background}"/><path d="M8.6 8H11.1L19.4 20H16.9z" fill="${diagonal}"/><rect x="7.5" y="7" width="3.6" height="14" rx="1" fill="${letter}"/><rect x="16.9" y="7" width="3.6" height="14" rx="1" fill="${letter}"/></svg>`;
}

/** Pour <img src> dans les images générées (icônes, partage) */
export const logoDataUri = (opts?: { square?: boolean }) => `data:image/svg+xml;base64,${Buffer.from(logoSvg(opts)).toString("base64")}`;
