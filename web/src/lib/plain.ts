/**
 * Copie en objets JavaScript ordinaires. Les lignes lues dans SQLite (node:sqlite) n'ont pas de prototype,
 * et Next refuse de les transmettre d'un composant serveur à un composant du navigateur : la page plante.
 * Toute donnée passée en propriété à un composant « use client » depuis une page serveur passe par ici.
 */
export function plain<T>(value: T): T {
  return structuredClone(value);
}
