interface ResultFieldProps {
  label: string;
  unit: string;
  value: number | null;
  formula?: string;
  decimals?: number;
}

export default function ResultField({ label, unit, value, formula, decimals = 4 }: ResultFieldProps) {
  return (
    <div className="flex items-center gap-2 group relative">
      <span className="text-sm font-medium text-gray-700 w-28 shrink-0">{label}</span>
      <output
        className="w-32 rounded border border-orange-300 bg-orange-50 px-3 py-1.5 text-sm text-right font-mono text-gray-800"
        title={formula}
      >
        {value !== null && Number.isFinite(value) ? value.toFixed(decimals) : "—"}
      </output>
      <span className="text-xs text-gray-500 w-16">{unit}</span>
      {formula && (
        <div className="absolute left-full ml-2 hidden group-hover:block bg-gray-800 text-white text-xs rounded px-2 py-1 whitespace-nowrap z-10 print:hidden">
          {formula}
        </div>
      )}
    </div>
  );
}
