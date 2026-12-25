import InputField from "../common/InputField";
import Card from "../common/Card";
import FormActions from "../common/FormActions";
import PolarPlot from "../common/PolarPlot";
import ConversionSection from "./ConversionSection";
import { calculate, unitLabel } from "../../lib/vibrationEngine";
import { useT, type Translate } from "../../context/language";
import { quantityLabel } from "./labels";
import { useUnitSystem } from "../../context/unitSystem";
import { num, usePersistentForm } from "../../hooks/usePersistentForm";
import type { FrequencyUnit, VibrationSource, ConversionResult, Detection, PhaseConvention } from "../../types/vibration";

export interface VibrationSettings {
  phaseConvention: PhaseConvention;
  detection: Record<VibrationSource, Detection>;
}

const EMPTY = {
  frequency: "",
  displacementAmp: "",
  displacementPhase: "",
  velocityAmp: "",
  velocityPhase: "",
  accelerationAmp: "",
  accelerationPhase: "",
};

const EXAMPLES: Record<FrequencyUnit, Record<string, typeof EMPTY>> = {
  hz: {
    english: { ...EMPTY, frequency: "60", displacementAmp: "2", displacementPhase: "45", velocityAmp: "0.5", velocityPhase: "120", accelerationAmp: "1", accelerationPhase: "200" },
    metric: { ...EMPTY, frequency: "60", displacementAmp: "50", displacementPhase: "45", velocityAmp: "10", velocityPhase: "120", accelerationAmp: "9.8", accelerationPhase: "200" },
  },
  cpm: {
    english: { ...EMPTY, frequency: "3600", displacementAmp: "2", displacementPhase: "45", velocityAmp: "0.5", velocityPhase: "120", accelerationAmp: "1", accelerationPhase: "200" },
    metric: { ...EMPTY, frequency: "3600", displacementAmp: "50", displacementPhase: "45", velocityAmp: "10", velocityPhase: "120", accelerationAmp: "9.8", accelerationPhase: "200" },
  },
};

const SOURCES: VibrationSource[] = ["displacement", "velocity", "acceleration"];
const COLORS: Record<VibrationSource, string> = {
  displacement: "#3b82f6",
  velocity: "#22c55e",
  acceleration: "#ef4444",
};
const FORMULAS: Record<string, string> = {
  "displacement>velocity": "vel = freq × disp / K_dv",
  "displacement>acceleration": "accel = disp × (freq / K_da)²",
  "velocity>displacement": "disp = K_dv × vel / freq",
  "velocity>acceleration": "accel = vel × freq / K_va",
  "acceleration>displacement": "disp = accel × (K_da / freq)²",
  "acceleration>velocity": "vel = K_va × accel / freq",
};

interface FrequencyDomainCardProps {
  freqUnit: FrequencyUnit;
  title: string;
  settings: VibrationSettings;
}

function ampError(s: string, t: Translate): string | null {
  if (s.trim() === "") return null;
  const v = num(s);
  return Number.isFinite(v) && v >= 0 ? null : t("Debe ser ≥ 0", "Must be ≥ 0");
}

function phaseError(s: string, t: Translate): string | null {
  if (s.trim() === "") return null;
  const v = num(s);
  return Number.isFinite(v) && v >= 0 && v < 360 ? null : t("Use 0 a 359.99°", "Use 0 to 359.99°");
}

export default function FrequencyDomainCard({ freqUnit, title, settings }: FrequencyDomainCardProps) {
  const { unitSystem } = useUnitSystem();
  const t = useT();
  const form = usePersistentForm(`vibration:${freqUnit}:${unitSystem}`, EMPTY);
  const v = form.values;
  const det = settings.detection;
  const opts = {
    displacementDetection: det.displacement,
    velocityDetection: det.velocity,
    accelerationDetection: det.acceleration,
    phaseConvention: settings.phaseConvention,
  };

  const freq = num(v.frequency);
  const freqError = v.frequency.trim() !== "" && !(freq > 0) ? t("Debe ser > 0", "Must be > 0") : null;

  const results = {} as Record<VibrationSource, ConversionResult | null>;
  for (const source of SOURCES) {
    const amp = num(v[`${source}Amp`]);
    const ph = num(v[`${source}Phase`]);
    const ok = freq > 0 && amp >= 0 && ph >= 0 && ph < 360;
    results[source] = ok
      ? calculate(freq, freqUnit, unitSystem, source, amp, ph, { ...opts, inputDetection: det[source] })
      : null;
  }

  return (
    <Card title={title}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <InputField
          label={t("Frecuencia", "Frequency")}
          unit={freqUnit.toUpperCase()}
          value={v.frequency}
          onChange={form.set("frequency")}
          min={0}
          error={freqError}
        />
        <FormActions
          onExample={() => form.reset(EXAMPLES[freqUnit][unitSystem])}
          onClear={() => form.reset(EMPTY)}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        {SOURCES.map((source) => {
          const r = results[source];
          const others = SOURCES.filter((s) => s !== source);
          return (
            <ConversionSection
              key={source}
              label={quantityLabel(source, t)}
              inputUnit={unitLabel(unitSystem, source, det[source])}
              amplitude={v[`${source}Amp`]}
              phase={v[`${source}Phase`]}
              onAmplitudeChange={form.set(`${source}Amp`)}
              onPhaseChange={form.set(`${source}Phase`)}
              amplitudeError={ampError(v[`${source}Amp`], t)}
              phaseError={phaseError(v[`${source}Phase`], t)}
              sourceAlt={r?.[`${source}_alt`] ?? null}
              results={others.map((o) => ({
                label: quantityLabel(o, t),
                data: r?.[o] ?? null,
                alt: r?.[`${o}_alt`] ?? null,
                formula: FORMULAS[`${source}>${o}`],
              }))}
            />
          );
        })}
      </div>

      {SOURCES.some((s) => results[s]) && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {SOURCES.map((source) => {
            const r = results[source];
            if (!r) return <div key={source} className="hidden lg:block" />;
            return (
              <PolarPlot
                key={source}
                title={t(`Desde ${quantityLabel(source, t).toLowerCase()}`, `From ${quantityLabel(source, t).toLowerCase()}`)}
                normalize
                note={t(
                  "Las flechas muestran solo la fase: las tres magnitudes tienen unidades distintas.",
                  "Arrows show phase only: the three quantities use different units.",
                )}
                vectors={SOURCES.map((q) => ({
                  label: quantityLabel(q, t),
                  magnitude: r[q].amplitude,
                  angle: r[q].phase,
                  unit: r[q].unit,
                  color: COLORS[q],
                }))}
              />
            );
          })}
        </div>
      )}
    </Card>
  );
}
