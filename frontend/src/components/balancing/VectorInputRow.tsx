interface VectorInputRowProps {
  label: string;
  magValue: string;
  angleValue: string;
  onMagChange: (v: string) => void;
  onAngleChange: (v: string) => void;
  magUnit: string;
}

export default function VectorInputRow({
  label,
  magValue,
  angleValue,
  onMagChange,
  onAngleChange,
  magUnit,
}: VectorInputRowProps) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-sm font-medium text-gray-700 w-32 shrink-0">
        {label}
      </label>
      <input
        type="number"
        value={magValue}
        onChange={(e) => onMagChange(e.target.value)}
        step="any"
        className="w-24 rounded border-2 border-yellow-400 bg-yellow-50 px-2 py-1.5 text-sm text-right font-mono focus:outline-none focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500"
        placeholder="Mag"
      />
      <span className="text-xs text-gray-500 w-20 shrink-0">{magUnit}</span>
      <input
        type="number"
        value={angleValue}
        onChange={(e) => onAngleChange(e.target.value)}
        min={0}
        max={359.99}
        step="any"
        className="w-24 rounded border-2 border-yellow-400 bg-yellow-50 px-2 py-1.5 text-sm text-right font-mono focus:outline-none focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500"
        placeholder="Angle"
      />
      <span className="text-xs text-gray-500 w-8">deg</span>
    </div>
  );
}
