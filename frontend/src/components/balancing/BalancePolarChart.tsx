import Plot from "react-plotly.js";
import type { PolarVector } from "../../types/balancing";

interface VectorTrace {
  name: string;
  vector: PolarVector;
  color: string;
}

interface BalancePolarChartProps {
  traces: VectorTrace[];
  title?: string;
}

export default function BalancePolarChart({ traces, title = "Balance Polar Plot" }: BalancePolarChartProps) {
  const validTraces = traces.filter((t) => t.vector.magnitude > 1e-10);
  if (validTraces.length === 0) return null;

  const maxAmp = Math.max(...validTraces.map((t) => t.vector.magnitude), 1e-10);

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <h4 className="text-sm font-semibold text-gray-600 mb-2 text-center">
        {title}
      </h4>
      <Plot
        data={validTraces.map((t) => ({
          type: "scatterpolar" as const,
          mode: "lines+markers" as const,
          name: `${t.name} (${t.vector.magnitude.toFixed(2)} @ ${t.vector.angle.toFixed(1)}\u00b0)`,
          r: [0, t.vector.magnitude / maxAmp],
          theta: [0, t.vector.angle],
          marker: { color: t.color, size: 8 },
          line: { color: t.color, width: 2 },
        }))}
        layout={{
          polar: {
            angularaxis: { direction: "clockwise", rotation: 90 },
            radialaxis: { visible: true, range: [0, 1.1] },
          },
          showlegend: true,
          legend: { x: 0, y: -0.2, orientation: "h" as const },
          margin: { t: 20, b: 80, l: 40, r: 40 },
          height: 400,
          font: { size: 11 },
        }}
        config={{ responsive: true, displayModeBar: false }}
        style={{ width: "100%" }}
      />
    </div>
  );
}
