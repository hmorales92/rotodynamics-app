import InputField from "../common/InputField";
import ResultField from "../common/ResultField";
import type { AmplitudePhase, VibrationSource } from "../../types/vibration";

interface ConversionSectionProps {
  source: VibrationSource;
  label: string;
  inputUnit: string;
  phaseUnit?: string;
  amplitude: string;
  phase: string;
  onAmplitudeChange: (v: string) => void;
  onPhaseChange: (v: string) => void;
  results: { label: string; data: AmplitudePhase | null; formula?: string }[];
}

export default function ConversionSection({
  label,
  inputUnit,
  amplitude,
  phase,
  onAmplitudeChange,
  onPhaseChange,
  results,
}: ConversionSectionProps) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <h4 className="text-sm font-semibold text-gray-600 mb-3 uppercase tracking-wide">
        Source: {label}
      </h4>
      <div className="space-y-2 mb-4">
        <InputField
          label="Amplitude"
          unit={inputUnit}
          value={amplitude}
          onChange={onAmplitudeChange}
          min={0}
        />
        <InputField
          label="Phase"
          unit="deg"
          value={phase}
          onChange={onPhaseChange}
          min={0}
          max={359.99}
        />
      </div>
      <div className="border-t border-gray-100 pt-3 space-y-2">
        {results.map((r) => (
          <div key={r.label} className="space-y-1">
            <ResultField
              label={`${r.label} Amp`}
              unit={r.data?.unit ?? ""}
              value={r.data?.amplitude ?? null}
              formula={r.formula}
            />
            <ResultField
              label={`${r.label} Phase`}
              unit="deg"
              value={r.data?.phase ?? null}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
