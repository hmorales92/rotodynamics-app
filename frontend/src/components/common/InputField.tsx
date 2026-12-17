import { useId } from "react";

interface InputFieldProps {
  label: string;
  unit: string;
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: string;
  /** Message shown under the field when the value is not valid. */
  error?: string | null;
}

export default function InputField({
  label,
  unit,
  value,
  onChange,
  min,
  max,
  step = "any",
  error,
}: InputFieldProps) {
  const id = useId();
  return (
    <div>
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="text-sm font-medium text-gray-700 w-28 shrink-0">
          {label}
        </label>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          min={min}
          max={max}
          step={step}
          aria-invalid={error ? true : undefined}
          className={`w-32 rounded border-2 px-3 py-1.5 text-sm text-right font-mono focus:outline-none focus:ring-1 ${
            error
              ? "border-red-400 bg-red-50 focus:border-red-500 focus:ring-red-500"
              : "border-yellow-400 bg-yellow-50 focus:border-yellow-500 focus:ring-yellow-500"
          }`}
        />
        <span className="text-xs text-gray-500 w-16">{unit}</span>
      </div>
      {error && <p className="ml-30 mt-0.5 text-xs text-red-600">{error}</p>}
    </div>
  );
}
