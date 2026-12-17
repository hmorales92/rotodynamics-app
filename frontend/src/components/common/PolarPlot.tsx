import { fmt, niceCeil } from "../../lib/format";

export interface PolarItem {
  label: string;
  magnitude: number;
  angle: number;
  color: string;
  unit?: string;
  dashed?: boolean;
}

interface PolarPlotProps {
  title: string;
  vectors: PolarItem[];
  /** Draw every vector with the same length (phase only), e.g. for mixed units. */
  normalize?: boolean;
  note?: string;
}

const SIZE = 340;
const C = SIZE / 2;
const R = 130;

/** 0° at the top, angles increase clockwise (same convention as the Excel plots). */
function point(r: number, angleDeg: number): [number, number] {
  const t = (angleDeg * Math.PI) / 180;
  return [C + r * Math.sin(t), C - r * Math.cos(t)];
}

export default function PolarPlot({ title, vectors, normalize = false, note }: PolarPlotProps) {
  const items = vectors.filter((v) => Number.isFinite(v.magnitude) && v.magnitude > 1e-12);
  if (items.length === 0) return null;

  const maxMag = Math.max(...items.map((v) => v.magnitude));
  const full = normalize ? 1 : niceCeil(maxMag);
  const rings = [0.25, 0.5, 0.75, 1];

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 break-inside-avoid">
      <h4 className="text-sm font-semibold text-gray-600 mb-2 text-center">{title}</h4>
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="mx-auto block w-full max-w-sm"
        role="img"
        aria-label={title}
      >
        <defs>
          {items.map((v, i) => (
            <marker
              key={i}
              id={`arrow-${i}-${v.color.replace("#", "")}`}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0,0 L10,5 L0,10 z" fill={v.color} />
            </marker>
          ))}
        </defs>

        {/* Rings */}
        {rings.map((f) => (
          <circle key={f} cx={C} cy={C} r={R * f} fill="none" stroke="#e5e7eb" strokeWidth={f === 1 ? 1.5 : 1} />
        ))}
        {/* Spokes and angle labels every 30° */}
        {Array.from({ length: 12 }, (_, k) => k * 30).map((a) => {
          const [x, y] = point(R, a);
          const [lx, ly] = point(R + 16, a);
          return (
            <g key={a}>
              <line x1={C} y1={C} x2={x} y2={y} stroke="#f3f4f6" strokeWidth={1} />
              <text x={lx} y={ly} fontSize="10" fill="#6b7280" textAnchor="middle" dominantBaseline="middle">
                {a}°
              </text>
            </g>
          );
        })}
        {/* Ring values */}
        {!normalize &&
          rings.map((f) => (
            <text key={f} x={C + 3} y={C - R * f - 2} fontSize="9" fill="#9ca3af">
              {fmt(full * f)}
            </text>
          ))}

        {/* Vectors */}
        {items.map((v, i) => {
          const r = normalize ? R * 0.92 : (R * v.magnitude) / full;
          const [x, y] = point(r, v.angle);
          return (
            <line
              key={i}
              x1={C}
              y1={C}
              x2={x}
              y2={y}
              stroke={v.color}
              strokeWidth={2.5}
              strokeDasharray={v.dashed ? "6 4" : undefined}
              markerEnd={`url(#arrow-${i}-${v.color.replace("#", "")})`}
            />
          );
        })}
        <circle cx={C} cy={C} r={2.5} fill="#374151" />
      </svg>

      <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs">
        {items.map((v, i) => (
          <li key={i} className="flex items-center gap-2">
            <span
              className="inline-block h-0.5 w-5 shrink-0"
              style={{ background: v.color, borderTop: v.dashed ? `2px dashed ${v.color}` : undefined }}
            />
            <span className="text-gray-700">
              {v.label}: <span className="font-mono">{fmt(v.magnitude)}</span>
              {v.unit ? ` ${v.unit}` : ""} @ <span className="font-mono">{fmt(v.angle, 1)}°</span>
            </span>
          </li>
        ))}
      </ul>
      {note && <p className="mt-2 text-center text-xs text-gray-400">{note}</p>}
    </div>
  );
}
