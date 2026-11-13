import { LogoMark } from "@/components/Logo";
import { EVENT_TYPE_INFO } from "@/lib/labels";

/* Un rappel tel que le bot le poste dans le salon de l'équipe */
export function DiscordPreview() {
  const scrim = EVENT_TYPE_INFO.SCRIM;
  // même contenu que le rappel du bot (bot/src/format.js)
  const fields: [string, string, boolean][] = [
    ["Équipe", "Nova Rush", true],
    ["Type", "Scrim", true],
    ["Adversaire", "Horizon", true],
    ["Maps", "Ascent, Lotus", true],
    ["Format", "BO3", true],
  ];
  return (
    <div className="rounded-lg border border-line bg-[#1e1f26] p-5" aria-hidden="true">
      <div className="flex gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-raised">
          <LogoMark className="h-7 w-7" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-semibold">Numori</span>
            <span className="rounded bg-[#5865f2] px-1 text-[10px] font-semibold text-white">APP</span>
            <span className="text-xs text-subtle">Aujourd&apos;hui à 20:00</span>
          </div>
          <p className="mt-1 text-sm">
            {["Kaze", "Brume", "Lynx", "Orage"].map((n) => (
              <span key={n} className="mr-1 rounded bg-[#3c4270] px-1 text-[#c9cdfb]">
                @{n}
              </span>
            ))}
          </p>
          <p className="mt-1 text-sm text-gray-300">
            <b className="text-foreground">Scrim</b> dans une heure : Scrim vs Horizon
            <br />
            Aussi convoqués : Pixel
          </p>
          <div className="mt-2 rounded border-l-4 bg-sunken p-3" style={{ borderColor: scrim.color }}>
            <div className="text-sm font-semibold">Scrim vs Horizon</div>
            <div className="mt-1 font-mono text-xs text-muted">mercredi 11 novembre 2026 21:00 - 23:00</div>
            <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
              {fields.map(([k, v]) => (
                <div key={k}>
                  <div className="font-semibold text-gray-200">{k}</div>
                  <div className="text-muted">{v}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 text-xs">
              <div className="font-semibold text-gray-200">Pas encore répondu</div>
              <div className="text-muted">Pixel</div>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-medium">
            <span className="rounded bg-line px-3 py-1.5">Voir sur Numori</span>
          </div>
        </div>
      </div>
    </div>
  );
}
