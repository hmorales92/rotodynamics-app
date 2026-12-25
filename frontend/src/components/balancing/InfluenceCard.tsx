import { useState } from "react";
import InputField from "../common/InputField";
import Card from "../common/Card";
import FormActions from "../common/FormActions";
import Notice from "../common/Notice";
import JobBar from "../common/JobBar";
import PolarPlot, { type PolarItem } from "../common/PolarPlot";
import VectorResultRow from "./VectorResultRow";
import { VecInput, SubHeading, MissingInputs, TrialEffectWarning, ForceRow } from "./shared";
import { UNITS, vec, calWeight, positive, MIN_CONDITION_INDEX, type Values } from "./balancingForm";
import { calculateInfluence } from "../../lib/influenceEngine";
import { toCsv } from "../../lib/jobs";
import { useUnitSystem } from "../../context/unitSystem";
import { useT, type Translate } from "../../context/language";
import { num, usePersistentForm } from "../../hooks/usePersistentForm";
import type {
  InfluenceInput,
  InfluenceResult,
  PolarVector,
  PhaseConvention,
  TrialMode,
  UnitSystem,
  WeightDirection,
} from "../../types/balancing";

const MAX_PLANES = 6;
const MAX_POINTS = 16;
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

type Mode = TrialMode | "known";

function emptyValues(): Values {
  const v: Values = {
    n: "2", m: "4", mode: "independent", phase: "lag", wdir: "against",
    rpm: "", rotorWeight: "", maxRpm: "", grade: "", verify: "no",
  };
  const vecKeys = (name: string) => {
    v[`${name}M`] = "";
    v[`${name}A`] = "";
  };
  for (const j of range(MAX_PLANES)) {
    v[`r${j}`] = "";
    v[`load${j}`] = "";
    vecKeys(`w${j}`);
  }
  for (const i of range(MAX_POINTS)) {
    v[`lbl${i}`] = "";
    v[`wt${i}`] = "1";
    vecKeys(`sr${i}`);
    vecKeys(`a${i}`);
    vecKeys(`res${i}`);
    for (const j of range(MAX_PLANES)) {
      vecKeys(`b${i}_${j}`);
      vecKeys(`s${i}_${j}`);
    }
  }
  return v;
}

const EMPTY = emptyValues();

/** 2 planes, X and Y probes at both bearings (4 points), trials removed between runs. */
function example(unitSystem: UnitSystem): Values {
  const v = { ...EMPTY };
  const english = unitSystem === "english";
  const k = english ? 1 : 25.4;
  const put = (name: string, m: number, a: number) => {
    v[`${name}M`] = String(Math.round(m * 1000) / 1000);
    v[`${name}A`] = String(a);
  };
  Object.assign(v, {
    n: "2", m: "4", mode: "independent", rpm: "3600", rotorWeight: english ? "2400" : "1090",
    maxRpm: "3780", grade: "2.5", r1: english ? "9" : "229", r2: english ? "9" : "229",
    load1: english ? "1200" : "545", load2: english ? "1200" : "545",
    lbl1: "Coj. 1 X", lbl2: "Coj. 1 Y", lbl3: "Coj. 2 X", lbl4: "Coj. 2 Y",
  });
  put("w1", 20, 45);
  put("w2", 15, 20);
  const rows: [number, number, number, number, number, number, number, number][] = [
    // slow roll, initial, run 1, run 2 (mag, angle)
    [0.3, 15, 4.1, 80, 5.9, 120, 4.4, 160],
    [0.2, 105, 3.7, 170, 5.1, 215, 4.0, 240],
    [0.25, 30, 2.9, 300, 3.6, 330, 4.8, 10],
    [0.1, 120, 2.6, 30, 3.3, 60, 4.1, 95],
  ];
  rows.forEach(([em, ea, am, aa, b1m, b1a, b2m, b2a], idx) => {
    const i = idx + 1;
    put(`sr${i}`, em * k, ea);
    put(`a${i}`, am * k, aa);
    put(`b${i}_1`, b1m * k, b1a);
    put(`b${i}_2`, b2m * k, b2a);
  });
  return v;
}

function clampInt(s: string, lo: number, hi: number, d: number): number {
  const x = Math.round(num(s));
  return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d;
}

interface Built {
  input: InfluenceInput | null;
  verifyIncomplete: boolean;
}

function build(v: Values, unitSystem: UnitSystem, n: number, m: number, mode: Mode): Built {
  const rpm = positive(v, "rpm");
  const planes: InfluenceInput["planes"] = [];
  for (const j of range(n)) {
    const r = positive(v, `r${j}`);
    if (!r) return { input: null, verifyIncomplete: false };
    const load = positive(v, `load${j}`);
    if (mode === "known") {
      planes.push({ radius: r, journal_load: load });
    } else {
      const w = calWeight(v, `w${j}`);
      if (!w) return { input: null, verifyIncomplete: false };
      planes.push({ radius: r, trial_weight: w[0], trial_angle: w[1], journal_load: load });
    }
  }
  const verify = v.verify === "yes";
  let verifyIncomplete = false;
  const points: InfluenceInput["points"] = [];
  const coefficients: PolarVector[][] = [];
  for (const i of range(m)) {
    const srBlank = (v[`sr${i}M`] ?? "").trim() === "" && (v[`sr${i}A`] ?? "").trim() === "";
    const sr = srBlank ? { magnitude: 0, angle: 0 } : vec(v, `sr${i}`);
    const a = vec(v, `a${i}`);
    const wt = num(v[`wt${i}`] ?? "1");
    if (!sr || !a || !(wt >= 0)) return { input: null, verifyIncomplete: false };
    const runs: PolarVector[] = [];
    const row: PolarVector[] = [];
    for (const j of range(n)) {
      const x = vec(v, mode === "known" ? `s${i}_${j}` : `b${i}_${j}`);
      if (!x) return { input: null, verifyIncomplete: false };
      (mode === "known" ? row : runs).push(x);
    }
    const res = verify ? vec(v, `res${i}`) : null;
    if (verify && !res) verifyIncomplete = true;
    points.push({ label: v[`lbl${i}`] || `P${i}`, slow_roll: sr, initial: a, trial_runs: runs, weight: wt, residual: res });
    coefficients.push(row);
  }
  if (!rpm) return { input: null, verifyIncomplete };
  if (verifyIncomplete) points.forEach((p) => (p.residual = null));
  return {
    input: {
      unit_system: unitSystem,
      speed_rpm: rpm,
      rotor_weight: positive(v, "rotorWeight"),
      planes,
      points,
      trial_mode: mode === "cumulative" ? "cumulative" : "independent",
      coefficients: mode === "known" ? coefficients : null,
      phase_convention: (v.phase === "lead" ? "lead" : "lag") as PhaseConvention,
      weight_angle_direction: (v.wdir === "with" ? "with" : "against") as WeightDirection,
      max_speed_rpm: positive(v, "maxRpm"),
      iso_grade: positive(v, "grade"),
    },
    verifyIncomplete,
  };
}

function resultsCsv(res: InfluenceResult, input: InfluenceInput, t: Translate, u: (typeof UNITS)[UnitSystem]): string {
  const rows: (string | number)[][] = [[t("Sección", "Section"), t("Elemento", "Item"), t("Magnitud", "Magnitude"), t("Unidad", "Unit"), t("Ángulo (°)", "Angle (deg)")]];
  res.correction.forEach((w, j) => rows.push([t("Corrección", "Correction"), `${t("Plano", "Plane")} ${j + 1}`, w.magnitude, u.calWt, w.angle]));
  res.correction_keep_trial?.forEach((w, j) =>
    rows.push([t("Corrección con peso de prueba puesto", "Correction with trial left in"), `${t("Plano", "Plane")} ${j + 1}`, w.magnitude, u.calWt, w.angle]),
  );
  res.unbalance_moment.forEach((x, j) => rows.push([t("Desbalance", "Unbalance"), `${t("Plano", "Plane")} ${j + 1}`, x, u.moment, ""]));
  res.force.forEach((x, j) => rows.push([t("Fuerza", "Force"), `${t("Plano", "Plane")} ${j + 1}`, x, u.force, ""]));
  res.tolerance?.forEach((tol, j) => {
    if (tol.api !== null) rows.push(["API 4W/N", `${t("Plano", "Plane")} ${j + 1}`, tol.api, u.moment, ""]);
    if (tol.iso !== null) rows.push([`ISO G${input.iso_grade}`, `${t("Plano", "Plane")} ${j + 1}`, tol.iso, u.moment, ""]);
  });
  res.initial_compensated.forEach((x, i) => rows.push([t("Vibración inicial compensada", "Initial vibration (compensated)"), input.points[i].label ?? `P${i + 1}`, x.magnitude, u.vib, x.angle]));
  res.predicted_residual.forEach((x, i) => rows.push([t("Residual predicho", "Predicted residual"), input.points[i].label ?? `P${i + 1}`, x.magnitude, u.vib, x.angle]));
  res.coefficients.forEach((row, i) =>
    row.forEach((x, j) => rows.push([t("Coeficiente de influencia", "Influence coefficient"), `${input.points[i].label ?? `P${i + 1}`} / ${t("plano", "plane")} ${j + 1}`, x.magnitude, u.sens, x.angle])),
  );
  res.measured_residual?.forEach((x, i) => rows.push([t("Residual medido (compensado)", "Measured residual (compensated)"), input.points[i].label ?? `P${i + 1}`, x.magnitude, u.vib, x.angle]));
  res.trim_correction?.forEach((w, j) => rows.push([t("Ajuste fino", "Trim correction"), `${t("Plano", "Plane")} ${j + 1}`, w.magnitude, u.calWt, w.angle]));
  rows.push([t("RMS inicial", "Initial RMS"), "", res.initial_rms, u.vib, ""]);
  rows.push([t("RMS predicho", "Predicted RMS"), "", res.predicted_rms, u.vib, ""]);
  if (res.measured_rms !== null) rows.push([t("RMS medido", "Measured RMS"), "", res.measured_rms, u.vib, ""]);
  rows.push([t("Índice de condición", "Condition index"), "", res.condition_index, "", ""]);
  return toCsv(rows);
}

function PassBadge({ value, limit }: { value: number; limit: number | null }) {
  const t = useT();
  if (limit === null) return null;
  const ok = value <= limit;
  return (
    <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${ok ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
      {ok ? t("cumple", "pass") : t("no cumple", "fail")}
    </span>
  );
}

const VIB_COLORS = ["#3b82f6", "#22c55e", "#8b5cf6", "#0ea5e9", "#14b8a6", "#6366f1"];
const WEIGHT_COLORS = ["#f97316", "#ef4444", "#db2777", "#ca8a04", "#9333ea", "#0f766e"];

export default function InfluenceCard() {
  const { unitSystem } = useUnitSystem();
  const t = useT();
  const units = UNITS[unitSystem];
  const formKey = `balancing:influence:${unitSystem}`;
  const form = usePersistentForm(formKey, EMPTY);
  const v = form.values;
  const [notice, setNotice] = useState<string | null>(null);

  const n = clampInt(v.n, 1, MAX_PLANES, 2);
  const m = clampInt(v.m, n, MAX_POINTS, Math.max(n, 4));
  const mode: Mode = v.mode === "cumulative" || v.mode === "known" ? v.mode : "independent";
  const planes = range(n);
  const points = range(m);

  const { input, verifyIncomplete } = build(v, unitSystem, n, m, mode);
  let result: InfluenceResult | null = null;
  let error: string | null = null;
  if (input) {
    try {
      result = calculateInfluence(input);
    } catch {
      error = t(
        "La matriz de influencia es singular: dos planos responden igual o un peso de prueba no tuvo efecto. Revisa las lecturas.",
        "The influence matrix is singular: two planes respond alike or a trial weight had no effect. Check the readings.",
      );
    }
  }

  const select = "rounded border border-gray-300 bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500";
  const smallInput = "w-20 rounded border-2 border-yellow-400 bg-yellow-50 px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-yellow-500";
  const label = (i: number) => v[`lbl${i}`] || `P${i}`;

  const useCoefficients = () => {
    if (!result) return;
    const next: Values = { ...v, mode: "known", verify: "no" };
    result.coefficients.forEach((row, i) =>
      row.forEach((c, j) => {
        next[`s${i + 1}_${j + 1}M`] = String(c.magnitude);
        next[`s${i + 1}_${j + 1}A`] = String(c.angle);
      }),
    );
    for (const i of points) {
      next[`a${i}M`] = "";
      next[`a${i}A`] = "";
    }
    form.reset(next);
    setNotice(
      t(
        "Coeficientes copiados. Escribe la nueva vibración inicial para calcular la corrección sin pesos de prueba. Guarda el trabajo para usarlos otro día.",
        "Coefficients copied. Type the new initial vibration to get the correction without trial weights. Save the job to use them another day.",
      ),
    );
  };

  return (
    <div className="space-y-4">
      <JobBar
        formKey={formKey}
        reportTitle={t("Informe de balanceo por coeficientes de influencia", "Influence-coefficient balancing report")}
        values={v}
        onLoad={(vals) => form.reset({ ...EMPTY, ...vals })}
        csv={() => (result && input ? resultsCsv(result, input, t, units) : null)}
      />

      <Card title={t("Configuración", "Setup")}>
        <div className="flex flex-wrap justify-between gap-3">
          <div className="flex flex-wrap gap-x-6 gap-y-3 items-end">
            <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
              {t("Planos de balanceo", "Balance planes")}
              <select className={select} value={n} onChange={(e) => form.setAll({ n: e.target.value, m: String(Math.max(m, Number(e.target.value))) })}>
                {range(MAX_PLANES).map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
              {t("Puntos de medición", "Measurement points")}
              <select className={select} value={m} onChange={(e) => form.set("m")(e.target.value)}>
                {range(MAX_POINTS).filter((k) => k >= n).map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
              {t("Coeficientes", "Coefficients")}
              <select className={select} value={mode} onChange={(e) => form.set("mode")(e.target.value)}>
                <option value="independent">{t("Corridas de prueba: cada peso se quita antes del siguiente", "Trial runs: each weight removed before the next")}</option>
                <option value="cumulative">{t("Corridas de prueba: los pesos se quedan puestos", "Trial runs: weights left in")}</option>
                <option value="known">{t("Conocidos (balanceo en un arranque)", "Known (one-shot balancing)")}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
              {t("Fase del instrumento", "Instrument phase")}
              <select className={select} value={v.phase} onChange={(e) => form.set("phase")(e.target.value)}>
                <option value="lag">{t("Atraso (Bently Nevada / System 1)", "Lag (Bently Nevada / System 1)")}</option>
                <option value="lead">{t("Adelanto", "Lead")}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
              {t("Ángulo de los pesos medido", "Weight angles measured")}
              <select className={select} value={v.wdir} onChange={(e) => form.set("wdir")(e.target.value)}>
                <option value="against">{t("Contra la rotación", "Against rotation")}</option>
                <option value="with">{t("A favor de la rotación", "With rotation")}</option>
              </select>
            </label>
          </div>
          <FormActions onExample={() => { form.reset(example(unitSystem)); setNotice(null); }} onClear={() => { form.reset(EMPTY); setNotice(null); }} />
        </div>
        <p className="mt-3 text-xs text-gray-500">
          {t(
            "Cada punto es un sensor a una velocidad (por ejemplo X e Y en cada cojinete, o la misma sonda a dos velocidades). Con más puntos que planos, la corrección minimiza la vibración residual por mínimos cuadrados. La fase de atraso se mide contra la rotación: si los ángulos de los pesos se miden en el otro sentido, la app los invierte.",
            "Each point is one probe at one speed (e.g. X and Y at each bearing, or the same probe at two speeds). With more points than planes, the correction minimises the residual vibration by least squares. Lag phase is measured against rotation: if weight angles are measured the other way, the app mirrors them.",
          )}
        </p>
      </Card>

      <Card title={t("Máquina y planos", "Machine and planes")}>
        <div className="space-y-2">
          <InputField label={t("Velocidad", "Speed")} unit="RPM" value={v.rpm} onChange={form.set("rpm")} min={0} />
          <InputField label={t("Peso del rotor", "Rotor weight")} unit={units.weight} value={v.rotorWeight} onChange={form.set("rotorWeight")} min={0} />
          <InputField label={t("Vel. máx. continua", "Max cont. speed")} unit="RPM" value={v.maxRpm} onChange={form.set("maxRpm")} min={0} />
          <InputField label={t("Grado ISO G", "ISO grade G")} unit="mm/s" value={v.grade} onChange={form.set("grade")} min={0} />
          <p className="text-xs text-gray-500">
            {t(
              "Peso del rotor, velocidad máxima, grado G y carga por plano son opcionales: sirven para la relación de fuerza y para comparar con la tolerancia API 617/684 (4W/N) e ISO 21940-11.",
              "Rotor weight, max speed, grade G and load per plane are optional: they give the force ratio and the comparison with the API 617/684 (4W/N) and ISO 21940-11 tolerances.",
            )}
          </p>
        </div>
        <div className="mt-3 pt-3 border-t border-gray-200 space-y-3">
          {planes.map((j) => (
            <div key={j} className="space-y-2">
              <SubHeading>{t("Plano", "Plane")} {j}</SubHeading>
              <InputField label={t("Radio", "Radius")} unit={units.radius} value={v[`r${j}`]} onChange={form.set(`r${j}`)} min={0} />
              <InputField label={t("Carga en cojinete", "Journal load")} unit={units.weight} value={v[`load${j}`]} onChange={form.set(`load${j}`)} min={0} />
              {mode !== "known" && (
                <VecInput label={`${t("Peso de prueba", "Trial weight")} W${j}`} unit={units.calWt} values={v} name={`w${j}`} set={form.set} weight />
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card title={t("Lecturas", "Readings")}>
        <div className="space-y-4">
          {points.map((i) => (
            <div key={i} className="space-y-2 rounded-lg border border-gray-200 bg-white p-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                  {t("Punto", "Point")} {i}
                  <input className={`${smallInput} w-36`} value={v[`lbl${i}`]} placeholder={t("p. ej. Coj. 1 X", "e.g. Brg 1 X")} onChange={(e) => form.set(`lbl${i}`)(e.target.value)} aria-label={`${t("Nombre del punto", "Point name")} ${i}`} />
                </label>
                {m > n && (
                  <label className="flex items-center gap-2 text-xs text-gray-600" title={t("Peso en mínimos cuadrados (0 = ignorar el punto)", "Least-squares weight (0 = ignore the point)")}>
                    {t("Peso en ajuste", "Fit weight")}
                    <input className={smallInput} type="number" step="any" min={0} value={v[`wt${i}`]} onChange={(e) => form.set(`wt${i}`)(e.target.value)} aria-label={`${t("Peso en ajuste del punto", "Fit weight of point")} ${i}`} />
                  </label>
                )}
              </div>
              <VecInput label={t("Slow roll (E)", "Slow roll (E)")} unit={units.vib} values={v} name={`sr${i}`} set={form.set} />
              <VecInput label={t("Inicial (A)", "Initial (A)")} unit={units.vib} values={v} name={`a${i}`} set={form.set} />
              {planes.map((j) =>
                mode === "known" ? (
                  <VecInput key={j} label={`S${i}${j} (${t("plano", "plane")} ${j})`} unit={units.sens} values={v} name={`s${i}_${j}`} set={form.set} />
                ) : (
                  <VecInput key={j} label={`${t("Con prueba", "With trial")} ${j} (B${i}${j})`} unit={units.vib} values={v} name={`b${i}_${j}`} set={form.set} />
                ),
              )}
              {v.verify === "yes" && (
                <VecInput label={t("Con corrección (R)", "With correction (R)")} unit={units.vib} values={v} name={`res${i}`} set={form.set} />
              )}
            </div>
          ))}
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={v.verify === "yes"} onChange={(e) => form.set("verify")(e.target.checked ? "yes" : "no")} />
          {t(
            "Corrida de verificación: escribir las lecturas con la corrección instalada",
            "Verification run: enter the readings with the correction installed",
          )}
        </label>
      </Card>

      {notice && <Notice tone="info">{notice}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      {!result && !error && <MissingInputs />}

      {result && input && (
        <>
          {result.condition_index < MIN_CONDITION_INDEX && (
            <Notice>
              <strong>{t("Los planos responden casi igual", "Planes respond almost alike")}</strong> (
              {t("índice de condición", "condition index")} {result.condition_index.toFixed(3)}).{" "}
              {t(
                "Errores pequeños de lectura pueden dar pesos grandes y poco fiables. Agrega puntos de medición, usa planos más separados o pesos de prueba mayores.",
                "Small reading errors can give large, unreliable weights. Add measurement points, use planes farther apart or larger trial weights.",
              )}
            </Notice>
          )}
          {result.trial_effect?.map((e, j) => <TrialEffectWarning key={j} ratio={e} plane={j + 1} />)}
          {verifyIncomplete && (
            <Notice tone="info">
              {t(
                "Para la corrida de verificación faltan lecturas con la corrección en algún punto.",
                "The verification run is missing a reading with the correction at some point.",
              )}
            </Notice>
          )}

          <Card title={t("Corrección", "Correction")}>
            <div className="space-y-1">
              {planes.map((j) => (
                <div key={j} className="space-y-1">
                  <VectorResultRow label={`${t("Agregar en plano", "Add at plane")} ${j}`} vector={result.correction[j - 1]} magUnit={units.calWt} />
                </div>
              ))}
            </div>
            {result.correction_keep_trial && (
              <div className="mt-3 pt-3 border-t border-gray-200 space-y-1">
                <SubHeading>{t("Si los pesos de prueba se dejan puestos", "If the trial weights stay installed")}</SubHeading>
                {planes.map((j) => (
                  <VectorResultRow key={j} label={`${t("Plano", "Plane")} ${j}`} vector={result.correction_keep_trial![j - 1]} magUnit={units.calWt} formula="W − Wprueba" />
                ))}
              </div>
            )}
            <div className="mt-3 pt-3 border-t border-gray-200 space-y-1">
              {planes.map((j) => (
                <ForceRow key={j} label={`${t("Fuerza", "Force")} P${j}`} force={result.force[j - 1]} ratio={result.force_ratio ? result.force_ratio[j - 1] : null} unit={units.force} />
              ))}
            </div>
            <p className="mt-3 text-sm text-gray-700">
              {t("Vibración RMS de todos los puntos", "RMS vibration over all points")}:{" "}
              <span className="font-mono">{result.initial_rms.toFixed(3)}</span> → {t("predicha", "predicted")}{" "}
              <span className="font-mono">{result.predicted_rms.toFixed(3)}</span> {units.vib}
              {result.measured_rms !== null && (
                <>
                  {" "}· {t("medida", "measured")} <span className="font-mono">{result.measured_rms.toFixed(3)}</span>
                </>
              )}
              . {t("Índice de condición", "Condition index")}: <span className="font-mono">{result.condition_index.toFixed(3)}</span>
              {result.trial_effect && (
                <>
                  . {t("Efecto de cada peso de prueba", "Effect of each trial weight")}:{" "}
                  <span className="font-mono">{result.trial_effect.map((e) => `${(e * 100).toFixed(0)} %`).join(" · ")}</span>
                </>
              )}
              .
            </p>
          </Card>

          <Card title={t("Desbalance y tolerancia", "Unbalance and tolerance")}>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs text-gray-500">
                  <th className="py-1 pr-2 font-medium">{t("Plano", "Plane")}</th>
                  <th className="py-1 pr-2 font-medium text-right">{t("Desbalance inicial", "Initial unbalance")} ({units.moment})</th>
                  <th className="py-1 pr-2 font-medium text-right">API 4W/N ({units.moment})</th>
                  <th className="py-1 pr-2 font-medium text-right">ISO G{input.iso_grade ?? "—"} ({units.moment})</th>
                  {result.residual_moment && (
                    <th className="py-1 font-medium text-right">{t("Residual tras corrección", "Residual after correction")} ({units.moment})</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {planes.map((j) => {
                  const tol = result.tolerance?.[j - 1] ?? null;
                  const limit = tol ? (tol.api !== null && tol.iso !== null ? Math.min(tol.api, tol.iso) : tol.api ?? tol.iso) : null;
                  return (
                    <tr key={j} className="border-b border-gray-100">
                      <td className="py-1 pr-2">{j}</td>
                      <td className="py-1 pr-2 text-right font-mono">
                        {result.unbalance_moment[j - 1].toFixed(2)} <PassBadge value={result.unbalance_moment[j - 1]} limit={limit} />
                      </td>
                      <td className="py-1 pr-2 text-right font-mono">{tol?.api != null ? tol.api.toFixed(2) : "—"}</td>
                      <td className="py-1 pr-2 text-right font-mono">{tol?.iso != null ? tol.iso.toFixed(2) : "—"}</td>
                      {result.residual_moment && (
                        <td className="py-1 text-right font-mono">
                          {result.residual_moment[j - 1].toFixed(2)} <PassBadge value={result.residual_moment[j - 1]} limit={limit} />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-gray-500">
              {t(
                "Desbalance = peso de corrección × radio. La tolerancia usa la carga en el cojinete de cada plano y la velocidad máxima continua (o la de balanceo si no hay). El residual tras la corrección sale de la corrida de verificación; se compara con la menor de las dos tolerancias.",
                "Unbalance = correction weight × radius. The tolerance uses each plane's journal load and the max continuous speed (or the balancing speed if empty). The residual after correction comes from the verification run and is compared with the smaller of the two tolerances.",
              )}
            </p>
          </Card>

          {result.trim_correction && (
            <Card title={t("Ajuste fino (corrida de verificación)", "Trim correction (verification run)")}>
              <p className="text-xs text-gray-500 mb-2">
                {t(
                  "Peso adicional para reducir la vibración que quedó, con los mismos coeficientes de influencia.",
                  "Extra weight to reduce the remaining vibration, using the same influence coefficients.",
                )}
              </p>
              {planes.map((j) => (
                <VectorResultRow key={j} label={`${t("Agregar en plano", "Add at plane")} ${j}`} vector={result.trim_correction![j - 1]} magUnit={units.calWt} />
              ))}
            </Card>
          )}

          <Card title={t("Vibración por punto", "Vibration per point")}>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs text-gray-500">
                  <th className="py-1 pr-2 font-medium">{t("Punto", "Point")}</th>
                  <th className="py-1 pr-2 font-medium text-right">{t("Inicial comp.", "Initial comp.")}</th>
                  <th className="py-1 pr-2 font-medium text-right">{t("Predicha", "Predicted")}</th>
                  {result.measured_residual && <th className="py-1 font-medium text-right">{t("Medida", "Measured")}</th>}
                </tr>
              </thead>
              <tbody>
                {points.map((i) => {
                  const a = result.initial_compensated[i - 1];
                  const p = result.predicted_residual[i - 1];
                  const r = result.measured_residual?.[i - 1];
                  const cell = (x: PolarVector) => `${x.magnitude.toFixed(3)} ∠ ${x.angle.toFixed(1)}°`;
                  return (
                    <tr key={i} className="border-b border-gray-100">
                      <td className="py-1 pr-2">{label(i)}</td>
                      <td className="py-1 pr-2 text-right font-mono">{cell(a)}</td>
                      <td className="py-1 pr-2 text-right font-mono">{cell(p)}</td>
                      {r && <td className="py-1 text-right font-mono">{cell(r)}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-gray-500">{units.vib}</p>
          </Card>

          <Card title={t("Coeficientes de influencia", "Influence coefficients")}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-xs text-gray-500">
                    <th className="py-1 pr-2 font-medium">{t("Punto", "Point")}</th>
                    {planes.map((j) => (
                      <th key={j} className="py-1 pr-2 font-medium text-right">{t("Plano", "Plane")} {j}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.coefficients.map((row, i) => (
                    <tr key={i} className="border-b border-gray-100">
                      <td className="py-1 pr-2">{label(i + 1)}</td>
                      {row.map((c, j) => (
                        <td key={j} className="py-1 pr-2 text-right font-mono">
                          {c.magnitude.toFixed(4)} ∠ {c.angle.toFixed(1)}°
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-gray-500">{units.sens}</p>
            {mode !== "known" && (
              <button type="button" onClick={useCoefficients} className="mt-3 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 print:hidden">
                {t("Usar estos coeficientes para balancear en un arranque", "Use these coefficients for one-shot balancing")}
              </button>
            )}
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <PolarPlot
              title={t("Vibración inicial (compensada)", "Initial vibration (compensated)")}
              vectors={points.map<PolarItem>((i) => ({
                label: label(i), magnitude: result.initial_compensated[i - 1].magnitude, angle: result.initial_compensated[i - 1].angle,
                unit: units.vib, color: VIB_COLORS[(i - 1) % VIB_COLORS.length],
              }))}
            />
            <PolarPlot
              title={t("Pesos de corrección", "Correction weights")}
              vectors={planes.map<PolarItem>((j) => ({
                label: `W${j}`, magnitude: result.correction[j - 1].magnitude, angle: result.correction[j - 1].angle,
                unit: "g", color: WEIGHT_COLORS[(j - 1) % WEIGHT_COLORS.length],
              }))}
            />
          </div>
        </>
      )}
    </div>
  );
}
