import { ImageResponse } from "next/og";

/** Image affichée quand on colle un lien du site dans Discord, sur les réseaux, etc. */
export const alt = "Numori : planning, dispos et strats des équipes esport";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const CELL = "#3a404d";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0f1115", padding: 72, color: "white" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          {/* même grille que le logo du site */}
          <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 14, background: "#1e222b", border: "2px solid #323844", borderRadius: 14 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ width: 22, height: 22, background: CELL, borderRadius: 4 }} />
              <div style={{ width: 22, height: 22, background: CELL, borderRadius: 4 }} />
              <div style={{ width: 22, height: 22, background: CELL, borderRadius: 4 }} />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ width: 22, height: 22, background: CELL, borderRadius: 4 }} />
              <div style={{ width: 52, height: 22, background: "#5b6ee1", borderRadius: 4 }} />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ width: 22, height: 22, background: CELL, borderRadius: 4 }} />
              <div style={{ width: 22, height: 22, background: CELL, borderRadius: 4 }} />
              <div style={{ width: 22, height: 22, background: CELL, borderRadius: 4 }} />
            </div>
          </div>
          <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: 2 }}>NUMORI</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05 }}>Le planning de toutes tes équipes</div>
          <div style={{ fontSize: 32, color: "#9ca3af" }}>Matchs, scrims, dispos des joueurs, stats et strats, avec un bot Discord pour les rappels.</div>
        </div>
        <div style={{ display: "flex", gap: 28, fontSize: 26, color: "#6b7280" }}>
          <span>Valorant</span>
          <span>League of Legends</span>
          <span>Counter-Strike 2</span>
          <span>Rocket League</span>
        </div>
      </div>
    ),
    size,
  );
}
