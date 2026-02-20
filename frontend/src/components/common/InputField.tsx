interface InputFieldProps {
  label: string;
  unit: string;
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: string;
}

export default function InputField({
  label,
  unit,
  value,
  onChange,
  min,
  max,
  step = "any",
}: InputFieldProps) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-sm font-medium text-gray-700 w-28 shrink-0">
        {label}
      </label>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        min={min}
        max={max}
        step={step}
        className="w-32 rounded border-2 border-yellow-400 bg-yellow-50 px-3 py-1.5 text-sm text-right font-mono focus:outline-none focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500"
      />
      <span className="text-xs text-gray-500 w-16">{unit}</span>
    </div>
  );
}
