import InputField from "../common/InputField";
import Card from "../common/Card";
import FormActions from "../common/FormActions";
import ResultField from "../common/ResultField";
import { UNITS } from "./balancingForm";
import { calculateTolerance } from "../../lib/influenceEngine";
import { useUnitSystem } from "../../context/unitSystem";
import { useT } from "../../context/language";
import { num, usePersistentForm } from "../../hooks/usePersistentForm";

const EMPTY = { maxRpm: "", load: "", radius: "", grade: "2.5", fraction: "10", trialRpm: "" };
const EXAMPLES = {
  english: { maxRpm: "10000", load: "1000", radius: "5", grade: "2.5", fraction: "10", trialRpm: "" },
  metric: { maxRpm: "3000", load: "1000", radius: "200", grade: "2.5", fraction: "10", trialRpm: "" },
};
const GRADES = ["0.4", "1", "2.5", "6.3", "16"];

/** Permissible residual unbalance (API 617/684, ISO 21940-11) and trial-weight size for one plane. */
export default function ToleranceCard() {
  const { unitSystem } = useUnitSystem();
  const t = useT();
  const units = UNITS[unitSystem];
  const form = usePersistentForm(`balancing:tolerance:${unitSystem}`, EMPTY);
  const v = form.values;
  const maxRpm = num(v.maxRpm);
  const load = num(v.load);
  const radius = num(v.radius);
  const grade = num(v.grade);
  const fraction = num(v.fraction) / 100;
  const trialRpm = num(v.trialRpm);
  const fracError = v.fraction.trim() !== "" && !(fraction > 0 && fraction <= 1) ? t("Entre 0 y 100 %", "Between 0 and 100%") : null;
  const r =
    maxRpm > 0 && load > 0 && radius > 0 && grade > 0 && fraction > 0 && fraction <= 1
      ? calculateTolerance({
          unit_system: unitSystem, max_speed_rpm: maxRpm, journal_load: load, radius, iso_grade: grade,
          trial_force_fraction: fraction, trial_speed_rpm: trialRpm > 0 ? trialRpm : null,
        })
      : null;

  return (
    <Card title={t("Tolerancia de desbalance y peso de prueba", "Unbalance tolerance and trial weight")}>
      <div className="flex flex-wrap justify-between gap-3">
        <div className="space-y-2">
          <InputField label={t("Vel. máx. continua", "Max cont. speed")} unit="RPM" value={v.maxRpm} onChange={form.set("maxRpm")} min={0} />
          <InputField label={t("Carga en cojinete", "Journal load")} unit={units.weight} value={v.load} onChange={form.set("load")} min={0} />
          <InputField label={t("Radio del peso", "Weight radius")} unit={units.radius} value={v.radius} onChange={form.set("radius")} min={0} />
          <div className="flex items-center gap-2">
            <InputField label={t("Grado ISO G", "ISO grade G")} unit="mm/s" value={v.grade} onChange={form.set("grade")} min={0} />
            <div className="flex gap-1 print:hidden">
              {GRADES.map((g) => (
                <button key={g} type="button" onClick={() => form.set("grade")(g)} className="rounded border border-gray-300 bg-white px-1.5 py-0.5 text-xs hover:bg-gray-100">
                  G{g}
                </button>
              ))}
            </div>
          </div>
          <InputField label={t("Fuerza de prueba", "Trial force")} unit={t("% de la carga", "% of load")} value={v.fraction} onChange={form.set("fraction")} min={0} max={100} error={fracError} />
          <InputField label={t("Vel. de prueba", "Trial speed")} unit="RPM" value={v.trialRpm} onChange={form.set("trialRpm")} min={0} />
        </div>
        <FormActions onExample={() => form.reset(EXAMPLES[unitSystem])} onClear={() => form.reset(EMPTY)} />
      </div>
      {r && (
        <div className="mt-4 pt-3 border-t border-gray-200 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <h4 className="text-sm font-semibold text-gray-600">API 617 / API 684 (4W/N)</h4>
            {r.api_oz_in !== null && <ResultField label={t("Tolerancia", "Tolerance")} unit="oz·in" value={r.api_oz_in} formula="4W/N" />}
            <ResultField label={t("Tolerancia", "Tolerance")} unit={units.moment} value={r.api_moment} />
            <ResultField label={t("En el radio", "At radius")} unit="g" value={r.api_grams} />
            <h4 className="text-sm font-semibold text-gray-600 pt-2">ISO 21940-11 G{v.grade}</h4>
            <ResultField label={t("Tolerancia", "Tolerance")} unit={units.moment} value={r.iso_moment} formula="9549 · G · m / N" />
            <ResultField label={t("En el radio", "At radius")} unit="g" value={r.iso_grams} />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-semibold text-gray-600">{t("Peso de prueba sugerido", "Suggested trial weight")}</h4>
            <ResultField label={t("Peso", "Weight")} unit="g" value={r.trial_weight} formula="F / (R · (RPM/K)²)" />
            <ResultField label={t("Fuerza", "Force")} unit={units.force} value={r.trial_force} />
            <p className="text-xs text-gray-500 max-w-xs">
              {t(
                "Regla práctica: un peso de prueba que produzca cerca del 10 % de la carga estática del cojinete suele cambiar la vibración lo suficiente (30 % o más) sin riesgo. Para cojinetes con holgura pequeña o máquinas cerca de una crítica, empieza más bajo.",
                "Rule of thumb: a trial weight giving about 10% of the static journal load usually changes the vibration enough (30% or more) without risk. For tight bearings or machines near a critical speed, start lower.",
              )}
            </p>
          </div>
        </div>
      )}
      <p className="mt-3 text-xs text-gray-500">
        {t(
          "La carga es la que soporta el cojinete más cercano al plano. API: U [oz·in] = 4·W [lb] / N; en SI, U [g·mm] = 6350·W [kg] / N. ISO: U [g·mm] = 9549·G·m [kg] / N.",
          "The load is what the bearing next to the plane carries. API: U [oz·in] = 4·W [lb] / N; SI, U [g·mm] = 6350·W [kg] / N. ISO: U [g·mm] = 9549·G·m [kg] / N.",
        )}
      </p>
    </Card>
  );
}
