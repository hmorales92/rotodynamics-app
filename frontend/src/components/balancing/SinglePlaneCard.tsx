import InputField from "../common/InputField";
import Card from "../common/Card";
import FormActions from "../common/FormActions";
import JobBar from "../common/JobBar";
import PolarPlot from "../common/PolarPlot";
import VectorResultRow from "./VectorResultRow";
import { VecInput, MissingInputs, TrialEffectWarning, KeepTrialRows, ForceRow } from "./shared";
import { UNITS, vec, calWeight, positive, emptyForm, exampleForm } from "./balancingForm";
import { calculateSinglePlane } from "../../lib/balancingEngine";
import { useUnitSystem } from "../../context/unitSystem";
import { usePersistentForm } from "../../hooks/usePersistentForm";
import { useT } from "../../context/language";

const EMPTY = emptyForm(["rpm", "radius", "rotorWeight"], ["sr", "a", "b", "w"]);

const EXAMPLES = {
  english: exampleForm(EMPTY, { rpm: "3600", radius: "6", rotorWeight: "500" }, {
    sr: [0.5, 180], a: [3, 45], b: [5, 80], w: [10, 0],
  }),
  metric: exampleForm(EMPTY, { rpm: "3000", radius: "150", rotorWeight: "250" }, {
    sr: [8, 90], a: [75, 135], b: [120, 170], w: [25, 270],
  }),
};

export default function SinglePlaneCard() {
  const { unitSystem } = useUnitSystem();
  const t = useT();
  const units = UNITS[unitSystem];
  const formKey = `balancing:1:${unitSystem}`;
  const form = usePersistentForm(formKey, EMPTY);
  const v = form.values;

  const rpm = positive(v, "rpm");
  const radius = positive(v, "radius");
  const rotorWeight = positive(v, "rotorWeight");
  const sr = vec(v, "sr");
  const a = vec(v, "a");
  const b = vec(v, "b");
  const w = calWeight(v, "w");

  // Cal weight as a vector (a negative weight is the same as one at angle + 180°)
  const wVec = w ? { magnitude: Math.abs(w[0]), angle: w[0] < 0 ? (w[1] + 180) % 360 : w[1] } : null;

  const result =
    rpm && radius && rotorWeight && sr && a && b && w
      ? calculateSinglePlane(unitSystem, rpm, radius, rotorWeight, sr, a, b, w[0], w[1])
      : null;

  return (
    <div className="space-y-4">
      <JobBar
        formKey={formKey}
        reportTitle={t("Informe de balanceo en 1 plano", "Single-plane balancing report")}
        values={v}
        onLoad={(vals) => form.reset({ ...EMPTY, ...vals })}
      />
      <Card title={t("Datos de la máquina", "Machine Parameters")}>
        <div className="flex flex-wrap justify-between gap-3">
          <div className="space-y-2">
            <InputField label={t("Velocidad", "Speed")} unit="RPM" value={v.rpm} onChange={form.set("rpm")} min={0} />
            <InputField label={t("Radio", "Radius")} unit={units.radius} value={v.radius} onChange={form.set("radius")} min={0} />
            <InputField label={t("Peso del rotor", "Rotor Weight")} unit={units.weight} value={v.rotorWeight} onChange={form.set("rotorWeight")} min={0} />
          </div>
          <FormActions onExample={() => form.reset(EXAMPLES[unitSystem])} onClear={() => form.reset(EMPTY)} />
        </div>
      </Card>

      <Card title={t("Datos de vibración", "Vibration Data")}>
        <div className="space-y-2">
          <VecInput label={t("Slow roll (E)", "Slow Roll (E)")} unit={units.vib} values={v} name="sr" set={form.set} />
          <VecInput label={t("Vib. inicial (A)", "Initial Vib (A)")} unit={units.vib} values={v} name="a" set={form.set} />
          <VecInput label={t("Con peso prueba (B)", "With Cal Wt (B)")} unit={units.vib} values={v} name="b" set={form.set} />
        </div>
        <div className="mt-3 pt-3 border-t border-gray-200 space-y-2">
          <VecInput label={t("Peso de prueba (W)", "Cal Weight (W)")} unit={units.calWt} values={v} name="w" set={form.set} weight />
        </div>
      </Card>

      {!result && <MissingInputs />}

      {result && (
        <>
          <TrialEffectWarning ratio={result.trial_effect_ratio} />
          <Card title={t("Resultados", "Results")}>
            <div className="space-y-2">
              <VectorResultRow label={t("A compensado", "Compensated A")} vector={result.initial_compensated} magUnit={units.vib} formula="Ac = A − E" />
              <VectorResultRow label={t("B compensado", "Compensated B")} vector={result.cal_compensated} magUnit={units.vib} formula="Bc = B − E" />
              <VectorResultRow label={t("Respuesta (C)", "Response (C)")} vector={result.response} magUnit={units.vib} formula="C = B − A" />
              <VectorResultRow label={t("Sensibilidad (S)", "Sensitivity (S)")} vector={result.sensitivity} magUnit={units.sens} formula="S = C / W" />
              <VectorResultRow label={t("Desbalance (U)", "Unbalance (U)")} vector={result.unbalance} magUnit={units.calWt} formula="U = Ac / S" />
              <VectorResultRow label={t("Peso a agregar", "Weight Add")} vector={result.weight_add} magUnit={units.calWt} formula={t("Wa = U @ (ángulo + 180)", "Wa = U @ (angle + 180)")} />
            </div>
            <KeepTrialRows rows={[{ label: t("Peso a agregar", "Weight Add"), vector: result.weight_add_keep_trial }]} />
            <div className="mt-3 pt-3 border-t border-gray-200 space-y-1">
              <ForceRow label={t("Fuerza", "Force")} force={result.force} ratio={result.force_ratio} unit={units.force} />
            </div>
          </Card>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <PolarPlot
              title={t("Vibración", "Vibration")}
              vectors={[
                { label: t("Inicial (Ac)", "Initial (Ac)"), magnitude: result.initial_compensated.magnitude, angle: result.initial_compensated.angle, unit: units.vib, color: "#3b82f6" },
                { label: t("Con peso prueba (Bc)", "With cal wt (Bc)"), magnitude: result.cal_compensated.magnitude, angle: result.cal_compensated.angle, unit: units.vib, color: "#8b5cf6" },
                { label: t("Respuesta (C)", "Response (C)"), magnitude: result.response.magnitude, angle: result.response.angle, unit: units.vib, color: "#22c55e" },
              ]}
            />
            <PolarPlot
              title={t("Pesos", "Weights")}
              vectors={[
                { label: t("Peso de prueba (W)", "Cal weight (W)"), magnitude: wVec?.magnitude ?? 0, angle: wVec?.angle ?? 0, unit: "g", color: "#64748b", dashed: true },
                { label: t("Desbalance (U)", "Unbalance (U)"), magnitude: result.unbalance.magnitude, angle: result.unbalance.angle, unit: "g", color: "#ef4444" },
                { label: t("Peso a agregar", "Weight add"), magnitude: result.weight_add.magnitude, angle: result.weight_add.angle, unit: "g", color: "#f97316" },
              ]}
            />
          </div>
        </>
      )}
    </div>
  );
}
