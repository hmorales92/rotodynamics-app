import { useState, useMemo } from "react";
import InputField from "../common/InputField";
import ConversionSection from "./ConversionSection";
import VectorPolarChart from "./VectorPolarChart";
import { calculate } from "../../lib/vibrationEngine";
import { useUnitSystem } from "../../context/UnitSystemContext";
import type { FrequencyUnit, VibrationSource, ConversionResult } from "../../types/vibration";

const UNITS = {
  english: { displacement: "Mils p-p", velocity: "IPS", acceleration: "G's" },
  metric: { displacement: "µm p-p", velocity: "mm/s", acceleration: "m/s²" },
};

interface SectionState {
  amplitude: string;
  phase: string;
}

const INITIAL: SectionState = { amplitude: "", phase: "" };

interface FrequencyDomainCardProps {
  freqUnit: FrequencyUnit;
  title: string;
}

export default function FrequencyDomainCard({ freqUnit, title }: FrequencyDomainCardProps) {
  const { unitSystem } = useUnitSystem();
  const [frequency, setFrequency] = useState("");
  const [sections, setSections] = useState<Record<VibrationSource, SectionState>>({
    displacement: { ...INITIAL },
    velocity: { ...INITIAL },
    acceleration: { ...INITIAL },
  });

  const units = UNITS[unitSystem];

  const updateSection = (source: VibrationSource, field: "amplitude" | "phase", value: string) => {
    setSections((prev) => ({
      ...prev,
      [source]: { ...prev[source], [field]: value },
    }));
  };

  const computeResult = (source: VibrationSource): ConversionResult | null => {
    const freq = parseFloat(frequency);
    const amp = parseFloat(sections[source].amplitude);
    const ph = parseFloat(sections[source].phase);
    if (isNaN(freq) || freq <= 0 || isNaN(amp) || amp < 0 || isNaN(ph) || ph < 0 || ph >= 360) {
      return null;
    }
    return calculate(freq, freqUnit, unitSystem, source, amp, ph);
  };

  const results = useMemo(() => ({
    displacement: computeResult("displacement"),
    velocity: computeResult("velocity"),
    acceleration: computeResult("acceleration"),
  }), [frequency, sections, unitSystem]);

  // Find the first non-null result for the chart
  const activeResult = results.displacement ?? results.velocity ?? results.acceleration;

  return (
    <div className="rounded-xl border border-gray-300 bg-gray-50 p-5">
      <h3 className="text-lg font-bold text-gray-800 mb-4">{title}</h3>
      <div className="mb-4">
        <InputField
          label="Frequency"
          unit={freqUnit.toUpperCase()}
          value={frequency}
          onChange={setFrequency}
          min={0}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <ConversionSection
          source="displacement"
          label="Displacement"
          inputUnit={units.displacement}
          amplitude={sections.displacement.amplitude}
          phase={sections.displacement.phase}
          onAmplitudeChange={(v) => updateSection("displacement", "amplitude", v)}
          onPhaseChange={(v) => updateSection("displacement", "phase", v)}
          results={[
            { label: "Velocity", data: results.displacement?.velocity ?? null, formula: "vel = freq × disp / K_dv" },
            { label: "Acceleration", data: results.displacement?.acceleration ?? null, formula: "accel = disp × (freq / K_da)²" },
          ]}
        />
        <ConversionSection
          source="velocity"
          label="Velocity"
          inputUnit={units.velocity}
          amplitude={sections.velocity.amplitude}
          phase={sections.velocity.phase}
          onAmplitudeChange={(v) => updateSection("velocity", "amplitude", v)}
          onPhaseChange={(v) => updateSection("velocity", "phase", v)}
          results={[
            { label: "Displacement", data: results.velocity?.displacement ?? null, formula: "disp = K_dv × vel / freq" },
            { label: "Acceleration", data: results.velocity?.acceleration ?? null, formula: "accel = vel × freq / K_va" },
          ]}
        />
        <ConversionSection
          source="acceleration"
          label="Acceleration"
          inputUnit={units.acceleration}
          amplitude={sections.acceleration.amplitude}
          phase={sections.acceleration.phase}
          onAmplitudeChange={(v) => updateSection("acceleration", "amplitude", v)}
          onPhaseChange={(v) => updateSection("acceleration", "phase", v)}
          results={[
            { label: "Displacement", data: results.acceleration?.displacement ?? null, formula: "disp = accel × (K_da / freq)²" },
            { label: "Velocity", data: results.acceleration?.velocity ?? null, formula: "vel = K_va × accel / freq" },
          ]}
        />
      </div>

      {activeResult && (
        <VectorPolarChart result={activeResult} />
      )}
    </div>
  );
}
