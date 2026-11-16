"use client";

import { useEffect, useState } from "react";

/** Astuces affichées pendant les attentes longues : courtes, utiles, une à la fois */
const TIPS = [
  "Épingle le lien d'équipe dans ton salon : les nouveaux joueurs s'en servent aussi.",
  "« Comme la semaine dernière » reprend toutes tes dispos en un clic.",
  "Ctrl K pour retrouver n'importe quel scrim, adversaire ou joueur.",
  "Le bot ping les joueurs convoqués une heure avant chaque événement.",
  "La semaine type pose tous tes entraînements réguliers en une fois.",
  "Sur la page Dispos, les créneaux suggérés tiennent compte des événements déjà prévus.",
  "Après un match Valorant, les stats des joueurs s'importent toutes seules.",
  "Les fiches adversaires gardent ton bilan et tes notes contre chaque équipe.",
  "Installe Numori sur ton téléphone : « Ajouter à l'écran d'accueil ».",
];

/**
 * Chargement aux couleurs de Numori, pour les vraies attentes (ouverture de l'appli, import des stats, création d'un tournoi) :
 * le logo se dessine en boucle et une astuce change toutes les 3 secondes.
 * N'apparaît qu'après `delay` ms, pour ne jamais clignoter sur une attente courte.
 * `overlay` : par-dessus la page (action en cours) ; sinon il prend la place du contenu.
 */
export default function BrandLoader({ label, delay = 1000, overlay = false }: { label?: string; delay?: number; overlay?: boolean }) {
  const [visible, setVisible] = useState(delay === 0);
  const [tip, setTip] = useState(0);
  useEffect(() => {
    if (visible) return;
    const t = setTimeout(() => {
      // astuce de départ tirée au hasard quand le chargement apparaît (jamais côté serveur : même affichage des deux côtés)
      setTip(Math.floor(Math.random() * TIPS.length));
      setVisible(true);
    }, delay);
    return () => clearTimeout(t);
  }, [delay, visible]);
  useEffect(() => {
    if (!visible) return;
    const t = setInterval(() => setTip((i) => (i + 1) % TIPS.length), 3000);
    return () => clearInterval(t);
  }, [visible]);

  const body = visible && (
    <div className="flex max-w-xs flex-col items-center gap-5 text-center" role="status" aria-live="polite">
      <svg viewBox="0 0 28 28" className="brand-loader h-16 w-16" aria-hidden="true">
        <rect x="0.5" y="0.5" width="27" height="27" rx="6" fill="#5b6ee1" />
        <line className="brand-loader-diag" x1="9.85" y1="8" x2="18.15" y2="20" stroke="#f2b544" strokeWidth="2.06" pathLength={1} />
        <rect className="brand-loader-bar" x="7.5" y="7" width="3.6" height="14" rx="1" fill="#ffffff" />
        <rect className="brand-loader-bar brand-loader-bar-2" x="16.9" y="7" width="3.6" height="14" rx="1" fill="#ffffff" />
      </svg>
      <div className="space-y-2">
        <p className="text-sm font-medium text-gray-200">{label ?? "Chargement"}</p>
        <p key={tip} className="brand-loader-tip min-h-[2.5rem] text-sm text-gray-400">
          {TIPS[tip]}
        </p>
      </div>
    </div>
  );

  if (overlay) {
    return visible ? <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-6">{body}</div> : null;
  }
  return <main className="flex flex-1 items-center justify-center p-6">{body}</main>;
}
