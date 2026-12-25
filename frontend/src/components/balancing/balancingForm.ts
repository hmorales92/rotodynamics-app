import { num } from "../../hooks/usePersistentForm";
import type { PolarVector, UnitSystem } from "../../types/balancing";

export const UNITS: Record<
  UnitSystem,
  { vib: string; radius: string; weight: string; calWt: string; force: string; sens: string; moment: string }
> = {
  english: { vib: "mils p-p", radius: "in", weight: "lb", calWt: "g", force: "lb", sens: "mils p-p/g", moment: "g·in" },
  metric: { vib: "µm p-p", radius: "mm", weight: "kg", calWt: "g", force: "kgf", sens: "µm p-p/g", moment: "g·mm" },
};

/** Rule-of-thumb thresholds used for the warnings below. */
export const MIN_TRIAL_EFFECT = 0.3;
export const MIN_CONDITION_INDEX = 0.2;

export type Values = Record<string, string>;

/** Vibration vector from `${name}M` / `${name}A` fields (magnitude ≥ 0, 0 ≤ angle < 360). */
export function vec(v: Values, name: string): PolarVector | null {
  const m = num(v[`${name}M`]);
  const a = num(v[`${name}A`]);
  if (!(m >= 0) || !(a >= 0 && a < 360)) return null;
  return { magnitude: m, angle: a };
}

/** Calibration weight: non-zero (negative means removed), 0 ≤ angle ≤ 360. */
export function calWeight(v: Values, name: string): [number, number] | null {
  const m = num(v[`${name}M`]);
  const a = num(v[`${name}A`]);
  if (!Number.isFinite(m) || m === 0 || !(a >= 0 && a <= 360)) return null;
  return [m, a];
}

export function positive(v: Values, name: string): number | null {
  const x = num(v[name]);
  return x > 0 ? x : null;
}

/** Empty form values for the given scalar and vector field names. */
export function emptyForm(scalars: string[], vectors: string[]): Values {
  const out: Values = {};
  for (const s of scalars) out[s] = "";
  for (const n of vectors) {
    out[`${n}M`] = "";
    out[`${n}A`] = "";
  }
  return out;
}

/** Flatten a fixture-like example ({name: [mag, angle]}) into form values. */
export function exampleForm(base: Values, scalars: Values, vectors: Record<string, [number, number]>): Values {
  const out: Values = { ...base, ...scalars };
  for (const [n, [m, a]] of Object.entries(vectors)) {
    out[`${n}M`] = String(m);
    out[`${n}A`] = String(a);
  }
  return out;
}
