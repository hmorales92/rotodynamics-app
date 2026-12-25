import InputField from "../common/InputField";
import Card from "../common/Card";
import FormActions from "../common/FormActions";
import JobBar from "../common/JobBar";
import PolarPlot, { type PolarItem } from "../common/PolarPlot";
import VectorResultRow from "./VectorResultRow";
import { VecInput, SubHeading, MissingInputs, ConditionWarning, KeepTrialRows, ForceRow, TrialEffectWarning } from "./shared";
import { useT, type Translate } from "../../context/language";
import { UNITS, vec, calWeight, positive, emptyForm, exampleForm, type Values } from "./balancingForm";
import { calculateTwoPlane, calculateThreePlane } from "../../lib/balancingEngine";
import { useUnitSystem } from "../../context/unitSystem";
import { usePersistentForm } from "../../hooks/usePersistentForm";
import type { PolarVector, TwoPlaneResult, ThreePlaneResult, UnitSystem, Variant } from "../../types/balancing";

type Planes = 2 | 3;

function variantLabel(variant: Variant, t: Translate): string {
  if (variant === "A") return t("A: cada peso se pone y se quita por separado", "A: each weight added/removed independently");
  if (variant === "B")
    return t("B: primero W1, luego W2 (W1 se queda puesto)", "B: W1 added first, then W2 added (W1 remains)");
  return t("C: primero W2, luego W1 (W2 se queda puesto)", "C: W2 added first, then W1 added (W2 remains)");
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

function fields(n: Planes) {
  const idx = range(n);
  const scalars = ["rpm", "rotorWeight", ...idx.map((i) => `r${i}`), ...(n === 2 ? ["variant"] : [])];
  const vectors = [
    ...idx.map((i) => `sr${i}`),
    ...idx.map((i) => `a${i}`),
    ...idx.flatMap((plane) => idx.map((probe) => `b${probe}${plane}`)),
    ...idx.map((i) => `w${i}`),
  ];
  return { scalars, vectors };
}

const EMPTY: Record<Planes, Values> = {
  2: { ...emptyForm(fields(2).scalars, fields(2).vectors), variant: "A" },
  3: emptyForm(fields(3).scalars, fields(3).vectors),
};

const EXAMPLES: Record<Planes, Record<UnitSystem, Values>> = {
  2: {
    english: exampleForm(EMPTY[2], { rpm: "3600", r1: "6", r2: "8", rotorWeight: "1000", variant: "A" }, {
      sr1: [0.2, 10], sr2: [0.3, 200], a1: [3, 30], a2: [2.5, 120],
      b11: [5, 60], b21: [3, 150], b12: [4, 45], b22: [4.5, 100], w1: [10, 0], w2: [8, 90],
    }),
    metric: exampleForm(EMPTY[2], { rpm: "3600", r1: "150", r2: "200", rotorWeight: "1000", variant: "A" }, {
      sr1: [5, 10], sr2: [7.5, 200], a1: [75, 30], a2: [63, 120],
      b11: [127, 60], b21: [76, 150], b12: [102, 45], b22: [114, 100], w1: [10, 0], w2: [8, 90],
    }),
  },
  3: {
    english: exampleForm(EMPTY[3], { rpm: "3600", r1: "6", r2: "8", r3: "5", rotorWeight: "2000" }, {
      sr1: [0, 0], sr2: [0, 0], sr3: [0, 0], a1: [3, 30], a2: [2.5, 120], a3: [4, 210],
      b11: [5, 60], b21: [3.5, 150], b31: [6, 240], b12: [4, 45], b22: [4.5, 100], b32: [3, 190],
      b13: [3.5, 70], b23: [2, 160], b33: [5.5, 250], w1: [10, 0], w2: [8, 90], w3: [12, 45],
    }),
    metric: exampleForm(EMPTY[3], { rpm: "3000", r1: "150", r2: "200", r3: "120", rotorWeight: "900" }, {
      sr1: [5, 20], sr2: [4, 100], sr3: [6, 330], a1: [60, 80], a2: [45, 200], a3: [70, 300],
      b11: [90, 100], b21: [50, 210], b31: [72, 305], b12: [66, 70], b22: [80, 230], b32: [75, 290],
      b13: [62, 85], b23: [48, 190], b33: [95, 320], w1: [20, 0], w2: [-15, 120], w3: [25, 240],
    }),
  },
};

const VIB_COLORS = ["#3b82f6", "#22c55e", "#8b5cf6"];
const WEIGHT_COLORS = ["#f97316", "#ef4444", "#db2777"];

type Result = TwoPlaneResult | ThreePlaneResult;

function compute(n: Planes, unitSystem: UnitSystem, v: Values): Result | null {
  const idx = range(n);
  const rpm = positive(v, "rpm");
  const rw = positive(v, "rotorWeight");
  const r = idx.map((i) => positive(v, `r${i}`));
  const sr = idx.map((i) => vec(v, `sr${i}`));
  const a = idx.map((i) => vec(v, `a${i}`));
  const b: Record<string, PolarVector | null> = {};
  for (const plane of idx) for (const probe of idx) b[`${probe}${plane}`] = vec(v, `b${probe}${plane}`);
  const w = idx.map((i) => calWeight(v, `w${i}`));

  if (!rpm || !rw || r.some((x) => !x) || sr.some((x) => !x) || a.some((x) => !x)) return null;
  if (Object.values(b).some((x) => !x) || w.some((x) => !x)) return null;
  const R = r as number[];
  const S = sr as PolarVector[];
  const A = a as PolarVector[];
  const B = b as Record<string, PolarVector>;
  const W = w as [number, number][];

  if (n === 2) {
    const variant = (["A", "B", "C"].includes(v.variant) ? v.variant : "A") as Variant;
    return calculateTwoPlane(
      unitSystem, variant, rpm, R[0], R[1], rw, S[0], S[1], A[0], A[1],
      B["11"], B["21"], B["12"], B["22"], W[0][0], W[0][1], W[1][0], W[1][1],
    );
  }
  return calculateThreePlane(
    unitSystem, rpm, R[0], R[1], R[2], rw, S[0], S[1], S[2], A[0], A[1], A[2],
    B["11"], B["21"], B["31"], B["12"], B["22"], B["32"], B["13"], B["23"], B["33"],
    W[0][0], W[0][1], W[1][0], W[1][1], W[2][0], W[2][1],
  );
}

/** Pick `${prefix}${i}` style fields from the result in a type-safe way. */
function planeVectors(res: Result, n: Planes) {
  const three = n === 3 ? (res as ThreePlaneResult) : null;
  return {
    a: [res.a1c, res.a2c, ...(three ? [three.a3c] : [])],
    u: [res.unbalance_1, res.unbalance_2, ...(three ? [three.unbalance_3] : [])],
    wa: [res.weight_add_1, res.weight_add_2, ...(three ? [three.weight_add_3] : [])],
    keep: [res.weight_add_keep_trial_1, res.weight_add_keep_trial_2, ...(three ? [three.weight_add_keep_trial_3] : [])],
    force: [
      [res.force_1, res.force_ratio_1],
      [res.force_2, res.force_ratio_2],
      ...(three ? [[three.force_3, three.force_ratio_3]] : []),
    ],
    effect: [res.trial_effect_1, res.trial_effect_2, ...(three ? [three.trial_effect_3] : [])],
    s: three
      ? [[three.s11, three.s12, three.s13], [three.s21, three.s22, three.s23], [three.s31, three.s32, three.s33]]
      : [[res.s11, res.s12], [res.s21, res.s22]],
  };
}

export default function MultiPlaneCard({ planes }: { planes: Planes }) {
  const { unitSystem } = useUnitSystem();
  const t = useT();
  const units = UNITS[unitSystem];
  const formKey = `balancing:${planes}:${unitSystem}`;
  const form = usePersistentForm(formKey, EMPTY[planes]);
  const v = form.values;
  const idx = range(planes);
  const result = compute(planes, unitSystem, v);
  const pv = result ? planeVectors(result, planes) : null;

  return (
    <div className="space-y-4">
      <JobBar
        formKey={formKey}
        reportTitle={t(`Informe de balanceo en ${planes} planos`, `${planes}-plane balancing report`)}
        values={v}
        onLoad={(vals) => form.reset({ ...EMPTY[planes], ...vals })}
      />
      {planes === 2 && (
        <Card title={t("Secuencia de pesos de prueba", "Weight Sequence Variant")}>
          <div className="space-y-2">
            {(["A", "B", "C"] as Variant[]).map((variant) => (
              <label key={variant} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="variant"
                  value={variant}
                  checked={v.variant === variant}
                  onChange={() => form.set("variant")(variant)}
                  className="text-blue-600"
                />
                <span className="text-sm">{variantLabel(variant, t)}</span>
              </label>
            ))}
          </div>
        </Card>
      )}

      <Card title={t("Datos de la máquina", "Machine Parameters")}>
        <div className="flex flex-wrap justify-between gap-3">
          <div className="space-y-2">
            <InputField label={t("Velocidad", "Speed")} unit="RPM" value={v.rpm} onChange={form.set("rpm")} min={0} />
            {idx.map((i) => (
              <InputField key={i} label={`${t("Radio plano", "Radius Plane")} ${i}`} unit={units.radius} value={v[`r${i}`]} onChange={form.set(`r${i}`)} min={0} />
            ))}
            <InputField label={t("Peso del rotor", "Rotor Weight")} unit={units.weight} value={v.rotorWeight} onChange={form.set("rotorWeight")} min={0} />
          </div>
          <FormActions onExample={() => form.reset(EXAMPLES[planes][unitSystem])} onClear={() => form.reset(EMPTY[planes])} />
        </div>
      </Card>

      <Card title={t("Datos de vibración", "Vibration Data")}>
        <div className="space-y-2">
          <SubHeading>{t("Slow roll (runout)", "Slow Roll (Runout)")}</SubHeading>
          {idx.map((i) => (
            <VecInput key={i} label={`E${i} (${t("sensor", "Probe")} ${i})`} unit={units.vib} values={v} name={`sr${i}`} set={form.set} />
          ))}
          <SubHeading>{t("Vibración inicial", "Initial Vibration")}</SubHeading>
          {idx.map((i) => (
            <VecInput key={i} label={`A${i} (${t("sensor", "Probe")} ${i})`} unit={units.vib} values={v} name={`a${i}`} set={form.set} />
          ))}
          {idx.map((plane) => (
            <div key={plane} className="space-y-2">
              <SubHeading>{t("Peso de prueba en el plano", "Cal Weight at Plane")} {plane}</SubHeading>
              {idx.map((probe) => (
                <VecInput
                  key={probe}
                  label={`B${probe}${plane} (${t("sensor", "Probe")} ${probe})`}
                  unit={units.vib}
                  values={v}
                  name={`b${probe}${plane}`}
                  set={form.set}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="mt-3 pt-3 border-t border-gray-200 space-y-2">
          <SubHeading>{t("Pesos de prueba", "Calibration Weights")}</SubHeading>
          {idx.map((i) => (
            <VecInput key={i} label={`W${i} (${t("plano", "Plane")} ${i})`} unit={units.calWt} values={v} name={`w${i}`} set={form.set} weight />
          ))}
        </div>
      </Card>

      {!result && <MissingInputs />}

      {result && pv && (
        <>
          <ConditionWarning index={result.condition_index} />
          {idx.map((i) => (
            <TrialEffectWarning key={i} ratio={pv.effect[i - 1]} plane={i} />
          ))}
          <Card title={t("Resultados", "Results")}>
            <SubHeading>
              {t("Matriz de sensibilidad", "Sensitivity Matrix")} ({planes}×{planes})
            </SubHeading>
            <div className={`grid grid-cols-1 ${planes === 3 ? "xl:grid-cols-3" : "lg:grid-cols-2"} gap-x-4 gap-y-1 mb-4 mt-2`}>
              {idx.map((plane) => (
                <div key={plane} className="space-y-1">
                  {idx.map((probe) => (
                    <VectorResultRow key={probe} label={`S${probe}${plane}`} vector={pv.s[probe - 1][plane - 1]} magUnit={units.sens} />
                  ))}
                </div>
              ))}
            </div>
            <p className="text-xs text-gray-500 mb-3">
              {t("Índice de condición", "Condition index")}:{" "}
              <span className="font-mono">{result.condition_index.toFixed(3)}</span> (
              {t(
                "1 = planos totalmente independientes, cerca de 0 = los planos responden igual",
                "1 = planes fully independent, near 0 = planes respond alike",
              )}
              ). {t("Efecto de cada peso de prueba", "Effect of each trial weight")}:{" "}
              <span className="font-mono">{pv.effect.map((e) => `${(e * 100).toFixed(0)} %`).join(" · ")}</span>.
            </p>

            <SubHeading>{t("Solución de balanceo", "Balance Solution")}</SubHeading>
            <div className="space-y-1 mb-2 mt-2">
              {idx.map((i) => (
                <div key={i} className="space-y-1">
                  <VectorResultRow label={`${t("Desbalance", "Unbalance")} U${i}`} vector={pv.u[i - 1]} magUnit={units.calWt} />
                  <VectorResultRow label={`${t("Peso a agregar", "Weight Add")} W${i}`} vector={pv.wa[i - 1]} magUnit={units.calWt} />
                </div>
              ))}
            </div>
            <KeepTrialRows rows={idx.map((i) => ({ label: `${t("Peso a agregar", "Weight Add")} W${i}`, vector: pv.keep[i - 1] }))} />

            <div className="border-t border-gray-200 pt-3 mt-3 space-y-1">
              {idx.map((i) => (
                <ForceRow key={i} label={`${t("Fuerza", "Force")} P${i}`} force={pv.force[i - 1][0]} ratio={pv.force[i - 1][1]} unit={units.force} />
              ))}
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <PolarPlot
              title={t("Vibración inicial (compensada)", "Initial vibration (compensated)")}
              vectors={idx.map<PolarItem>((i) => ({
                label: `A${i}`, magnitude: pv.a[i - 1].magnitude, angle: pv.a[i - 1].angle, unit: units.vib, color: VIB_COLORS[i - 1],
              }))}
            />
            <PolarPlot
              title={t("Pesos de corrección", "Correction weights")}
              vectors={idx.map<PolarItem>((i) => ({
                label: `W${i} ${t("agregar", "add")}`, magnitude: pv.wa[i - 1].magnitude, angle: pv.wa[i - 1].angle, unit: "g", color: WEIGHT_COLORS[i - 1],
              }))}
            />
          </div>
        </>
      )}
    </div>
  );
}
