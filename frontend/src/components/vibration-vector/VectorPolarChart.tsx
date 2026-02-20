import Plot from "react-plotly.js";
import type { ConversionResult } from "../../types/vibration";

interface VectorPolarChartProps {
  result: ConversionResult;
}

export default function VectorPolarChart({ result }: VectorPolarChartProps) {
  const { displacement: d, velocity: v, acceleration: a } = result;

  // Normalize amplitudes so the largest vector fills the chart
  const maxAmp = Math.max(d.amplitude, v.amplitude, a.amplitude, 1e-10);

  const traces = [
    {
      name: `Disp (${d.amplitude.toFixed(4)} ${d.unit})`,
      r: [0, d.amplitude / maxAmp],
      theta: [0, d.phase],
      color: "#3b82f6",
    },
    {
      name: `Vel (${v.amplitude.toFixed(4)} ${v.unit})`,
      r: [0, v.amplitude / maxAmp],
      theta: [0, v.phase],
      color: "#22c55e",
    },
    {
      name: `Accel (${a.amplitude.toFixed(4)} ${a.unit})`,
      r: [0, a.amplitude / maxAmp],
      theta: [0, a.phase],
      color: "#ef4444",
    },
  ];

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <h4 className="text-sm font-semibold text-gray-600 mb-2 text-center">
        Vector Polar Plot
      </h4>
      <Plot
        data={traces.map((t) => ({
          type: "scatterpolar" as const,
          mode: "lines+markers" as const,
          name: t.name,
          r: t.r,
          theta: t.theta,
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
          margin: { t: 20, b: 60, l: 40, r: 40 },
          height: 380,
          font: { size: 11 },
        }}
        config={{ responsive: true, displayModeBar: false }}
        style={{ width: "100%" }}
      />
    </div>
  );
}
