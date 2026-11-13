"use client";

import { forwardRef } from "react";
import { BOARD_GAMES, type BoardContent, type BoardGame, type BoardItem } from "@/lib/boardModel";

/** Pointe de flèche à partir des deux derniers points d'un tracé */
function arrowHead(points: [number, number][]) {
  const [x1, y1] = points[points.length - 2];
  const [x2, y2] = points[points.length - 1];
  const a = Math.atan2(y2 - y1, x2 - x1);
  const s = 22;
  const p = (da: number) => `${x2 - s * Math.cos(a + da)},${y2 - s * Math.sin(a + da)}`;
  return `${x2},${y2} ${p(0.45)} ${p(-0.45)}`;
}

const FONT = "system-ui, sans-serif";

type Props = {
  game: BoardGame;
  mapIcon: string | null;
  items: BoardItem[];
  draft?: BoardItem | null;
  selectedId?: string | null;
  content: BoardContent | null;
  onPointerDown?: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerMove?: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerUp?: (e: React.PointerEvent<SVGSVGElement>) => void;
  className?: string;
  cursor?: string;
};

/** La minimap et tout ce qui est posé dessus, dans un repère 0..1000 */
const BoardCanvas = forwardRef<SVGSVGElement, Props>(function BoardCanvas(
  { game, mapIcon, items, draft, selectedId, content, onPointerDown, onPointerMove, onPointerUp, className, cursor },
  ref,
) {
  const colors = BOARD_GAMES[game].colors;
  const unit = (id: string) => content?.units.find((u) => u.id === id);

  /** Pion rond avec l'icône d'un agent ou d'un champion */
  function token(it: BoardItem & { team: "us" | "them" }, icon: string | undefined, selected: boolean) {
    return (
      <>
        <circle cx={it.x} cy={it.y} r={36} fill="#16161d" stroke={selected ? "white" : colors[it.team]} strokeWidth={5} />
        {icon ? (
          <image href={icon} x={it.x - 31} y={it.y - 31} width={62} height={62} clipPath="url(#board-round)" />
        ) : (
          <text x={it.x} y={it.y} fill="white" fontSize={18} textAnchor="middle" dominantBaseline="middle" fontFamily={FONT}>
            ?
          </text>
        )}
      </>
    );
  }

  /** Petit rond avec une ou deux lettres (grenades, balises) */
  function badge(x: number, y: number, r: number, fill: string, label: string, stroke: string) {
    return (
      <>
        <circle cx={x} cy={y} r={r} fill={fill} stroke={stroke} strokeWidth={3} />
        {label && (
          <text x={x} y={y + 1} fill="#0b0b0f" fontSize={r * 0.95} fontWeight={800} fontFamily={FONT} textAnchor="middle" dominantBaseline="middle">
            {label}
          </text>
        )}
      </>
    );
  }

  function render(it: BoardItem, isDraft = false) {
    const selected = !isDraft && it.id === selectedId;
    const common = { "data-id": isDraft ? undefined : it.id };
    const ring = (team: "us" | "them") => (selected ? "white" : colors[team]);
    switch (it.k) {
      case "zone":
        return (
          <g key={it.id} {...common}>
            <circle cx={it.x} cy={it.y} r={it.r} fill={it.color} fillOpacity={0.28} stroke={it.color} strokeWidth={3} />
            {selected && <circle className="board-selection" cx={it.x} cy={it.y} r={it.r + 6} fill="none" stroke="white" strokeDasharray="6 6" strokeWidth={2} />}
          </g>
        );
      case "path": {
        const pts = it.points.map((p) => p.join(",")).join(" ");
        return (
          <g key={it.id} {...common}>
            {/* zone de clic plus large que le trait */}
            <polyline points={pts} fill="none" stroke="transparent" strokeWidth={22} />
            <polyline points={pts} fill="none" stroke={it.color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={selected ? "14 8" : undefined} />
            {it.arrow && <polygon points={arrowHead(it.points)} fill={it.color} />}
          </g>
        );
      }
      case "text":
        return (
          <g key={it.id} {...common}>
            <text
              x={it.x}
              y={it.y}
              fill={it.color}
              fontSize={30}
              fontWeight={700}
              fontFamily={FONT}
              textAnchor="middle"
              dominantBaseline="middle"
              stroke="#0b0b0f"
              strokeWidth={6}
              paintOrder="stroke"
              textDecoration={selected ? "underline" : undefined}
            >
              {it.text}
            </text>
          </g>
        );
      case "spike":
        return (
          <g key={it.id} {...common}>
            <polygon
              points={`${it.x},${it.y - 26} ${it.x + 22},${it.y} ${it.x},${it.y + 26} ${it.x - 22},${it.y}`}
              fill="#f43f5e"
              stroke={selected ? "white" : "#0b0b0f"}
              strokeWidth={4}
            />
            <text x={it.x} y={it.y + 1} fill="white" fontSize={game === "cs2" ? 13 : 16} fontWeight={800} fontFamily={FONT} textAnchor="middle" dominantBaseline="middle">
              {game === "cs2" ? "C4" : "S"}
            </text>
          </g>
        );
      case "agent":
        return (
          <g key={it.id} {...common}>
            {token(it, unit(it.agent)?.icon, selected)}
          </g>
        );
      case "champion":
        return (
          <g key={it.id} {...common}>
            {token(it, unit(it.champ)?.icon, selected)}
          </g>
        );
      case "player":
        return (
          <g key={it.id} {...common}>
            <circle cx={it.x} cy={it.y} r={30} fill={colors[it.team]} stroke={selected ? "white" : "#0b0b0f"} strokeWidth={4} />
            <text
              x={it.x}
              y={it.y + 1}
              fill="#0b0b0f"
              fontSize={it.label.length > 2 ? 20 : 26}
              fontWeight={800}
              fontFamily={FONT}
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {it.label}
            </text>
          </g>
        );
      case "ability": {
        const ab = unit(it.agent)?.abilities.find((x) => x.slot === it.slot);
        return (
          <g key={it.id} {...common}>
            <circle cx={it.x} cy={it.y} r={24} fill="#0b0b0f" fillOpacity={0.85} stroke={ring(it.team)} strokeWidth={3} />
            {ab && <image href={ab.icon} x={it.x - 16} y={it.y - 16} width={32} height={32} />}
          </g>
        );
      }
      case "util":
        return (
          <g key={it.id} {...common}>
            {it.util === "smoke" && (
              <>
                <circle cx={it.x} cy={it.y} r={44} fill="#cbd5e1" fillOpacity={0.6} stroke={selected ? "white" : "#94a3b8"} strokeWidth={3} />
                <circle cx={it.x} cy={it.y} r={7} fill={colors[it.team]} />
              </>
            )}
            {it.util === "molly" && (
              <>
                <circle cx={it.x} cy={it.y} r={36} fill="#f97316" fillOpacity={0.45} stroke={selected ? "white" : "#f97316"} strokeWidth={3} />
                <circle cx={it.x} cy={it.y} r={7} fill={colors[it.team]} />
              </>
            )}
            {it.util === "flash" && badge(it.x, it.y, 18, "#fef9c3", "F", ring(it.team))}
            {it.util === "he" && badge(it.x, it.y, 18, "#86efac", "HE", ring(it.team))}
            {it.util === "ward" && badge(it.x, it.y, 15, "#facc15", "", ring(it.team))}
            {it.util === "pink" && badge(it.x, it.y, 15, "#ec4899", "", ring(it.team))}
          </g>
        );
    }
  }

  return (
    <svg
      ref={ref}
      viewBox="0 0 1000 1000"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ touchAction: "none", cursor }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <defs>
        <clipPath id="board-round" clipPathUnits="objectBoundingBox">
          <circle cx={0.5} cy={0.5} r={0.5} />
        </clipPath>
      </defs>
      <rect width={1000} height={1000} fill="#0b0b0f" />
      {mapIcon && <image href={mapIcon} width={1000} height={1000} preserveAspectRatio="xMidYMid meet" />}
      {items.map((it) => render(it))}
      {draft && render(draft, true)}
    </svg>
  );
});

export default BoardCanvas;
