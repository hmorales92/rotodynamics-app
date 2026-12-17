import { useId, type ReactNode } from "react";
import { num } from "../../hooks/usePersistentForm";
import type { PolarVector } from "../../types/balancing";
import { MIN_CONDITION_INDEX, MIN_TRIAL_EFFECT, type Values } from "./balancingForm";
import Notice from "../common/Notice";
import VectorResultRow from "./VectorResultRow";

interface VecInputProps {
  label: string;
  unit: string;
  values: Values;
  name: string;
  set: (field: string) => (value: string) => void;
  /** Calibration weights may be negative and allow 360°. */
  weight?: boolean;
}

const inputCls =
  "w-24 rounded border-2 px-2 py-1.5 text-sm text-right font-mono focus:outline-none focus:ring-1";
const okCls = "border-yellow-400 bg-yellow-50 focus:border-yellow-500 focus:ring-yellow-500";
const badCls = "border-red-400 bg-red-50 focus:border-red-500 focus:ring-red-500";

export function VecInput({ label, unit, values, name, set, weight = false }: VecInputProps) {
  const id = useId();
  const mStr = values[`${name}M`] ?? "";
  const aStr = values[`${name}A`] ?? "";
  const m = num(mStr);
  const a = num(aStr);
  const mBad = mStr.trim() !== "" && (weight ? !Number.isFinite(m) || m === 0 : !(m >= 0));
  const aBad = aStr.trim() !== "" && !(a >= 0 && (weight ? a <= 360 : a < 360));
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="text-sm font-medium text-gray-700 w-32 shrink-0">
          {label}
        </label>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step="any"
          value={mStr}
          onChange={(e) => set(`${name}M`)(e.target.value)}
          className={`${inputCls} ${mBad ? badCls : okCls}`}
          placeholder="Mag"
          aria-label={`${label} magnitude`}
          aria-invalid={mBad || undefined}
        />
        <span className="text-xs text-gray-500 w-20 shrink-0">{unit}</span>
        <input
          type="number"
          inputMode="decimal"
          step="any"
          min={0}
          max={weight ? 360 : 359.99}
          value={aStr}
          onChange={(e) => set(`${name}A`)(e.target.value)}
          className={`${inputCls} ${aBad ? badCls : okCls}`}
          placeholder="Angle"
          aria-label={`${label} angle`}
          aria-invalid={aBad || undefined}
        />
        <span className="text-xs text-gray-500 w-8">deg</span>
      </div>
      {(mBad || aBad) && (
        <p className="ml-34 text-xs text-red-600">
          {mBad && (weight ? "Weight must be non-zero (negative = removed). " : "Magnitude must be ≥ 0. ")}
          {aBad && (weight ? "Angle 0 to 360°." : "Angle 0 to 359.99°.")}
        </p>
      )}
    </div>
  );
}

export function SubHeading({ children }: { children: ReactNode }) {
  return <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide pt-2">{children}</h4>;
}

/** "Fill in all fields" hint shown instead of results. */
export function MissingInputs() {
  return (
    <p className="rounded-lg border border-dashed border-gray-300 bg-white px-4 py-3 text-sm text-gray-500 print:hidden">
      Results appear when every field above has a valid value. Use “Load example” to see a worked case.
    </p>
  );
}

export function ConditionWarning({ index }: { index: number }) {
  if (!Number.isFinite(index)) return null;
  if (index >= MIN_CONDITION_INDEX) return null;
  return (
    <Notice>
      <strong>Planes respond almost alike</strong> (condition index {index.toFixed(3)}, below{" "}
      {MIN_CONDITION_INDEX}). Small reading errors can produce large, unreliable correction weights. Check the
      readings, or use planes that are farther apart or a larger trial weight.
    </Notice>
  );
}

export function TrialEffectWarning({ ratio }: { ratio: number }) {
  if (!Number.isFinite(ratio) || ratio >= MIN_TRIAL_EFFECT) return null;
  return (
    <Notice>
      <strong>Small trial-weight effect:</strong> the response |C| is only {(ratio * 100).toFixed(0)}% of the
      initial vibration (rule of thumb: at least {MIN_TRIAL_EFFECT * 100}%). The result may not be reliable; a
      larger trial weight usually helps.
    </Notice>
  );
}

interface KeepTrialProps {
  rows: { label: string; vector: PolarVector }[];
}

/** Correction when the trial weights are left installed: Wa − W. */
export function KeepTrialRows({ rows }: KeepTrialProps) {
  return (
    <div className="mt-3 pt-3 border-t border-gray-200 space-y-1">
      <SubHeading>If the trial weight stays installed</SubHeading>
      <p className="text-xs text-gray-500 mb-1">Add this instead of the weight above (Wa − W).</p>
      {rows.map((r) => (
        <VectorResultRow key={r.label} label={r.label} vector={r.vector} magUnit="Grams" formula="Wa − W" />
      ))}
    </div>
  );
}

export function ForceRow({ label, force, ratio, unit }: { label: string; force: number; ratio: number; unit: string }) {
  const box = "w-24 rounded border border-orange-300 bg-orange-50 px-2 py-1.5 text-sm text-right font-mono";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium text-gray-700 w-32">{label}</span>
      <output className={box}>{force.toFixed(4)}</output>
      <span className="text-xs text-gray-500 w-20">{unit}</span>
      <span className="text-sm font-medium text-gray-700 w-20" title="Unbalance force / rotor weight">
        Force ratio
      </span>
      <output className={box}>{ratio.toFixed(4)}</output>
    </div>
  );
}
