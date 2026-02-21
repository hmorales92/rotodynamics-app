import type { PolarVector } from "../../types/balancing";

interface VectorResultRowProps {
  label: string;
  vector: PolarVector | null;
  magUnit: string;
  formula?: string;
}

export default function VectorResultRow({
  label,
  vector,
  magUnit,
  formula,
}: VectorResultRowProps) {
  return (
    <div className="flex items-center gap-2 group relative">
      <label className="text-sm font-medium text-gray-700 w-32 shrink-0">
        {label}
      </label>
      <div className="w-24 rounded border border-orange-300 bg-orange-50 px-2 py-1.5 text-sm text-right font-mono text-gray-800">
        {vector ? vector.magnitude.toFixed(4) : "\u2014"}
      </div>
      <span className="text-xs text-gray-500 w-20 shrink-0">{magUnit}</span>
      <div className="w-24 rounded border border-orange-300 bg-orange-50 px-2 py-1.5 text-sm text-right font-mono text-gray-800">
        {vector ? vector.angle.toFixed(2) : "\u2014"}
      </div>
      <span className="text-xs text-gray-500 w-8">deg</span>
      {formula && (
        <div className="absolute left-full ml-2 hidden group-hover:block bg-gray-800 text-white text-xs rounded px-2 py-1 whitespace-nowrap z-10">
          {formula}
        </div>
      )}
    </div>
  );
}
