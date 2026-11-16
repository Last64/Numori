import { TIPS } from "@/lib/tips";

/**
 * Chargement à l'ouverture d'une page, sans JavaScript (c'est justement ce qui manque au tout début) :
 * invisible pendant une seconde, puis le logo qui se dessine et les astuces qui défilent, en CSS seulement.
 * Posé par-dessus les blocs gris des pages qui attendent le serveur ; disparaît avec eux quand la page arrive.
 */
export default function LaunchLoader({ label = "Ouverture de Numori" }: { label?: string }) {
  return (
    <div className="launch-loader pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-background/85 p-6" role="status" aria-live="polite">
      <div className="flex max-w-xs flex-col items-center gap-5 text-center">
        <svg viewBox="0 0 28 28" className="h-16 w-16" aria-hidden="true">
          <rect x="0.5" y="0.5" width="27" height="27" rx="6" fill="#5b6ee1" />
          <line className="brand-loader-diag" x1="9.85" y1="8" x2="18.15" y2="20" stroke="#f2b544" strokeWidth="2.06" pathLength={1} />
          <rect className="brand-loader-bar" x="7.5" y="7" width="3.6" height="14" rx="1" fill="#ffffff" />
          <rect className="brand-loader-bar brand-loader-bar-2" x="16.9" y="7" width="3.6" height="14" rx="1" fill="#ffffff" />
        </svg>
        <div className="space-y-2">
          <p className="text-sm font-medium text-gray-200">{label}</p>
          {/* les astuces se relaient toutes les 3 secondes, en CSS (voir .launch-tip dans globals.css) */}
          <div className="relative min-h-[2.75rem] w-72 max-w-full">
            {TIPS.map((t, i) => (
              <p key={t} className="launch-tip absolute inset-x-0 top-0 text-sm text-gray-400" style={{ animationDelay: `${1 + i * 3}s` }}>
                {t}
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
