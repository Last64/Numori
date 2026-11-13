import { ImageResponse } from "next/og";

const CELL = "#3a404d";

/**
 * Icône de l'appli installée : /pwa-icon/96, /pwa-icon/192, /pwa-icon/512,
 * et /pwa-icon/maskable (512, avec la marge que Android rogne pour faire un rond ou un carré arrondi).
 */
export async function GET(_req: Request, ctx: RouteContext<"/pwa-icon/[size]">) {
  const param = (await ctx.params).size;
  const maskable = param === "maskable";
  const size = maskable ? 512 : [96, 180, 192, 512].includes(Number(param)) ? Number(param) : 192;
  // la grille du logo occupe 64 % de l'icône (52 % pour la version rognée)
  const unit = (size * (maskable ? 0.52 : 0.64)) / 16;
  const cell = (w: number, color = CELL) => <div style={{ width: unit * w, height: unit * 4, background: color, borderRadius: unit }} />;
  const row = (children: React.ReactNode) => <div style={{ display: "flex", gap: unit * 2 }}>{children}</div>;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1e222b",
          borderRadius: maskable || size === 180 ? 0 : size * 0.22,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: unit * 2 }}>
          {row([cell(4), cell(4), cell(4)])}
          {row([cell(4), cell(10, "#5b6ee1")])}
          {row([cell(4), cell(4, "#3a404d"), cell(4)])}
        </div>
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=604800" } },
  );
}
