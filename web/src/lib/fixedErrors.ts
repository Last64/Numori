import type { ErrorRow } from "@/lib/errors";

/**
 * Les erreurs du journal (/admin) qui ont été corrigées, avec la date de mise en ligne du correctif.
 * À compléter à chaque correction : une erreur du journal qui correspond est affichée « corrigée » si elle date d'avant
 * le correctif, et « revenue » si elle s'est reproduite après (le correctif n'a pas suffi).
 */
export type FixedError = {
  /** morceau du message d'erreur */
  match: string;
  /** adresse de la page, si l'erreur ne concerne qu'elle */
  path?: string;
  /** mise en ligne du correctif (UTC) */
  fixedAt: string;
  /** la cause et ce qui a été changé, en une phrase */
  note: string;
  commit: string;
};

export const FIXED_ERRORS: FixedError[] = [
  {
    match: "Minified React error #418",
    path: "/planning",
    fixedAt: "2026-12-10T15:55:00Z",
    note: "Après minuit, le serveur (en heure UTC) préparait la page avec la veille. Il est maintenant à l'heure de Paris.",
    commit: "3b18ce6",
  },
  {
    match: "The router state header was sent but could not be parsed",
    fixedAt: "2026-12-10T15:55:00Z",
    note: "Requête trafiquée d'un robot, déjà refusée par le site. Ces requêtes ne sont plus enregistrées.",
    commit: "3b18ce6",
  },
];

export type FixState = { fix: FixedError; back: boolean };

/** La correction qui concerne cette erreur, et si l'erreur est revenue après */
export function fixState(e: Pick<ErrorRow, "message" | "path" | "at">): FixState | null {
  const fix = FIXED_ERRORS.find((f) => e.message.includes(f.match) && (!f.path || f.path === e.path));
  return fix ? { fix, back: Date.parse(e.at) > Date.parse(fix.fixedAt) } : null;
}
