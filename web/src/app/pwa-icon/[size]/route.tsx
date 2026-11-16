import { ImageResponse } from "next/og";
import { logoDataUri } from "@/lib/logo";

/**
 * Icône de l'appli installée : /pwa-icon/96, /pwa-icon/180, /pwa-icon/192, /pwa-icon/512,
 * et /pwa-icon/maskable (512, logo plus petit au centre : Android rogne les bords pour faire un rond ou un carré arrondi).
 * Fond bleu du logo jusqu'aux bords, pour que l'icône rognée reste pleine.
 */
export async function GET(_req: Request, ctx: RouteContext<"/pwa-icon/[size]">) {
  const param = (await ctx.params).size;
  const maskable = param === "maskable";
  const size = maskable ? 512 : [96, 180, 192, 512].includes(Number(param)) ? Number(param) : 192;
  // l'iPhone (180) et Android (maskable) arrondissent eux-mêmes : carré plein ; ailleurs, coins arrondis du logo
  const square = maskable || size === 180;
  const logo = maskable ? size * 0.78 : size;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: square ? "#5b6ee1" : "transparent" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- image générée, pas de page */}
        <img src={logoDataUri({ square })} width={logo} height={logo} alt="" />
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=604800" } },
  );
}
