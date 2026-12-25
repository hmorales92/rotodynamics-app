import InputField from "../common/InputField";
import ResultField from "../common/ResultField";
import type { AmplitudePhase } from "../../types/vibration";
import { useT } from "../../context/language";

export interface ConversionRow {
  label: string;
  data: AmplitudePhase | null;
  /** Same quantity in the other unit system (shown smaller, under the main value). */
  alt?: AmplitudePhase | null;
  formula?: string;
}

interface ConversionSectionProps {
  label: string;
  inputUnit: string;
  amplitude: string;
  phase: string;
  onAmplitudeChange: (v: string) => void;
  onPhaseChange: (v: string) => void;
  amplitudeError?: string | null;
  phaseError?: string | null;
  sourceAlt?: AmplitudePhase | null;
  results: ConversionRow[];
}

function AltLine({ alt }: { alt?: AmplitudePhase | null }) {
  if (!alt) return null;
  return (
    <p className="ml-30 text-xs text-gray-500 font-mono">
      = {alt.amplitude.toFixed(4)} {alt.unit}
    </p>
  );
}

export default function ConversionSection({
  label,
  inputUnit,
  amplitude,
  phase,
  onAmplitudeChange,
  onPhaseChange,
  amplitudeError,
  phaseError,
  sourceAlt,
  results,
}: ConversionSectionProps) {
  const t = useT();
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 break-inside-avoid">
      <h4 className="text-sm font-semibold text-gray-600 mb-3 uppercase tracking-wide">
        {t("Origen", "Source")}: {label}
      </h4>
      <div className="space-y-2 mb-4">
        <InputField
          label={t("Amplitud", "Amplitude")}
          unit={inputUnit}
          value={amplitude}
          onChange={onAmplitudeChange}
          min={0}
          error={amplitudeError}
        />
        <AltLine alt={sourceAlt} />
        <InputField
          label={t("Fase", "Phase")}
          unit="°"
          value={phase}
          onChange={onPhaseChange}
          min={0}
          max={359.99}
          error={phaseError}
        />
      </div>
      <div className="border-t border-gray-100 pt-3 space-y-3">
        {results.map((r) => (
          <div key={r.label} className="space-y-1">
            <ResultField
              label={`${r.label} ${t("amp.", "Amp")}`}
              unit={r.data?.unit ?? ""}
              value={r.data?.amplitude ?? null}
              formula={r.formula}
            />
            <AltLine alt={r.alt} />
            <ResultField label={`${r.label} ${t("fase", "Phase")}`} unit="°" value={r.data?.phase ?? null} decimals={2} />
          </div>
        ))}
      </div>
    </div>
  );
}
