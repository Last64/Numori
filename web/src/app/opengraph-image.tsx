import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { logoDataUri } from "@/lib/logo";

/** Image affichée quand on colle un lien du site dans Discord, sur les réseaux, etc. */
export const alt = "Numori : planning, dispos et strats des équipes esport";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// le générateur d'image ne lit pas le WOFF2 du site : Archivo Black en WOFF pour les titres, Geist (copiée depuis Next) pour le texte
// lues une fois à la construction ("use cache" : sinon la lecture de fichier rend l'image dynamique)
async function loadFonts() {
  "use cache";
  const dir = join(process.cwd(), "src/app/fonts");
  const [archivo, geist] = await Promise.all([readFile(join(dir, "archivo-black-latin.woff")), readFile(join(dir, "geist-regular.ttf"))]);
  return { archivo: new Uint8Array(archivo), geist: new Uint8Array(geist) };
}

export default async function Image() {
  const { archivo, geist } = await loadFonts();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0d1120", padding: 72, color: "#eef0f6" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- image générée, pas de page */}
          <img src={logoDataUri()} width={96} height={96} alt="" />
          <div style={{ fontFamily: "Archivo Black", fontSize: 40, letterSpacing: 2 }}>NUMORI</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ display: "flex", flexWrap: "wrap", columnGap: 22, fontFamily: "Archivo Black", fontSize: 80, lineHeight: 1.05, textTransform: "uppercase" }}>
            <span>Le planning des</span>
            <span style={{ color: "#b39cff" }}>équipes esport</span>
          </div>
          <div style={{ fontSize: 32, color: "#9aa2b8" }}>Matchs, scrims, dispos des joueurs, stats et strats, avec un bot Discord pour les rappels.</div>
        </div>
        <div style={{ display: "flex", gap: 28, fontSize: 26, color: "#6b7390" }}>
          <span>Valorant</span>
          <span>League of Legends</span>
          <span>Counter-Strike 2</span>
          <span>Rocket League</span>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Geist", data: Buffer.from(geist), style: "normal", weight: 400 }, { name: "Archivo Black", data: Buffer.from(archivo), style: "normal", weight: 400 }] },
  );
}
