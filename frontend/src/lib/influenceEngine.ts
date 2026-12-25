/**
 * General influence-coefficient balancing (N planes, M >= N measurement points)
 * and residual-unbalance tolerances. TypeScript mirror of
 * backend/app/modules/balancing/influence.py and tolerance.py.
 *
 * Response at point i to trial weight j: C_ij = B_ij - A_i (independent runs)
 * or B_ij - B_i,j-1 (trials left in). S_ij = C_ij / W_j, and the correction W
 * solves A + S W = 0 (M = N) or min ||D (A + S W)|| (M > N, weighted least squares).
 */
import type {
  InfluenceInput,
  InfluenceResult,
  PlaneTolerance,
  PolarVector,
  ToleranceInput,
  ToleranceResult,
  UnitSystem,
} from "../types/balancing";

const FORCE_CONSTANTS: Record<UnitSystem, number> = { english: 4000, metric: 29900 };
const G_PER_OZ = 28.349523125;
const MM_PER_IN = 25.4;
const KG_PER_LB = 0.45359237;

// ---------------------------------------------------------------------------
// Complex numbers
// ---------------------------------------------------------------------------

export interface Cx {
  re: number;
  im: number;
}
const cx = (re: number, im = 0): Cx => ({ re, im });
const add = (a: Cx, b: Cx): Cx => cx(a.re + b.re, a.im + b.im);
const sub = (a: Cx, b: Cx): Cx => cx(a.re - b.re, a.im - b.im);
const mul = (a: Cx, b: Cx): Cx => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const conj = (a: Cx): Cx => cx(a.re, -a.im);
const neg = (a: Cx): Cx => cx(-a.re, -a.im);
const abs = (a: Cx): number => Math.hypot(a.re, a.im);
const scale = (a: Cx, k: number): Cx => cx(a.re * k, a.im * k);
function div(a: Cx, b: Cx): Cx {
  const d = b.re * b.re + b.im * b.im;
  return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
}

export function toCx(mag: number, angleDeg: number): Cx {
  const r = (angleDeg * Math.PI) / 180;
  return cx(mag * Math.cos(r), mag * Math.sin(r));
}

const round4 = (n: number) => Math.round(n * 10000) / 10000;
const round2 = (n: number) => Math.round(n * 100) / 100;
const normalize = (a: number) => ((a % 360) + 360) % 360;

export function toPv(z: Cx): PolarVector {
  const mag = abs(z);
  if (mag < 1e-12) return { magnitude: 0, angle: 0 };
  const ang = normalize((Math.atan2(z.im, z.re) * 180) / Math.PI);
  return { magnitude: round4(mag), angle: normalize(round2(ang)) };
}

const rms = (v: Cx[]) => (v.length ? Math.sqrt(v.reduce((t, z) => t + abs(z) ** 2, 0) / v.length) : 0);
const dot = (a: Cx[], b: Cx[]) => a.reduce((t, z, i) => add(t, mul(conj(z), b[i])), cx(0));

/** Solve min ||S x - b|| (M x N, M >= N) by modified Gram-Schmidt QR. Throws if singular. */
export function leastSquares(s: Cx[][], b: Cx[]): Cx[] {
  const m = s.length;
  const n = s[0].length;
  const q: Cx[][] = Array.from({ length: n }, (_, j) => s.map((row) => row[j]));
  const r: Cx[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => cx(0)));
  for (let j = 0; j < n; j++) {
    for (let k = 0; k < j; k++) {
      r[k][j] = dot(q[k], q[j]);
      q[j] = q[j].map((z, i) => sub(z, mul(r[k][j], q[k][i])));
    }
    const norm = Math.sqrt(q[j].reduce((t, z) => t + abs(z) ** 2, 0));
    if (norm < 1e-12) {
      throw new Error("influence matrix is singular: two planes respond alike or a trial had no effect");
    }
    r[j][j] = cx(norm);
    q[j] = q[j].map((z) => scale(z, 1 / norm));
  }
  const qtb = q.map((col) => dot(col, b.slice(0, m)));
  const x: Cx[] = Array.from({ length: n }, () => cx(0));
  for (let j = n - 1; j >= 0; j--) {
    let acc = qtb[j];
    for (let k = j + 1; k < n; k++) acc = sub(acc, mul(r[j][k], x[k]));
    x[j] = div(acc, r[j][j]);
  }
  return x;
}

/** Hadamard ratio of the columns: sqrt|det(S^H S)| / prod ||S_:j||, between 0 and 1. */
export function conditionIndex(s: Cx[][]): number {
  const n = s[0].length;
  const norms = Array.from({ length: n }, (_, j) => Math.sqrt(s.reduce((t, row) => t + abs(row[j]) ** 2, 0)));
  if (norms.some((x) => x < 1e-12)) return 0;
  const cols: Cx[][] = Array.from({ length: n }, (_, j) => s.map((row) => scale(row[j], 1 / norms[j])));
  let prod = 1;
  for (let j = 0; j < n; j++) {
    for (let k = 0; k < j; k++) {
      const d = dot(cols[k], cols[j]);
      cols[j] = cols[j].map((z, i) => sub(z, mul(d, cols[k][i])));
    }
    const norm = Math.sqrt(cols[j].reduce((t, z) => t + abs(z) ** 2, 0));
    prod *= norm;
    if (norm < 1e-12) return 0;
    cols[j] = cols[j].map((z) => scale(z, 1 / norm));
  }
  return prod;
}

// ---------------------------------------------------------------------------
// Tolerances (API 617 / API 684 4W/N, ISO 21940-11) and trial-weight size
// ---------------------------------------------------------------------------

/** API 4W/N tolerance as g·in (English, load lb) or g·mm (metric, load kg). */
export function apiMoment(unitSystem: UnitSystem, load: number, maxRpm: number): number {
  if (unitSystem === "english") return ((4 * load) / maxRpm) * G_PER_OZ;
  return ((4 * (load / KG_PER_LB)) / maxRpm) * G_PER_OZ * MM_PER_IN;
}

/** ISO 21940-11 tolerance as g·in (English, mass lb) or g·mm (metric, mass kg). */
export function isoMoment(unitSystem: UnitSystem, load: number, maxRpm: number, grade: number): number {
  const omega = (2 * Math.PI * maxRpm) / 60;
  const massKg = unitSystem === "english" ? load * KG_PER_LB : load;
  const gmm = (1000 * grade * massKg) / omega;
  return unitSystem === "english" ? gmm / MM_PER_IN : gmm;
}

/** Grams that give an unbalance force of `fraction` × journal load at `radius`. */
export function trialWeight(unitSystem: UnitSystem, load: number, radius: number, rpm: number, fraction: number): number {
  const k = FORCE_CONSTANTS[unitSystem];
  return (fraction * load) / (radius * (rpm / k) ** 2);
}

export function calculateTolerance(inp: ToleranceInput): ToleranceResult {
  const api = apiMoment(inp.unit_system, inp.journal_load, inp.max_speed_rpm);
  const iso = isoMoment(inp.unit_system, inp.journal_load, inp.max_speed_rpm, inp.iso_grade ?? 2.5);
  const fraction = inp.trial_force_fraction ?? 0.1;
  const tw = trialWeight(inp.unit_system, inp.journal_load, inp.radius, inp.trial_speed_rpm || inp.max_speed_rpm, fraction);
  return {
    api_moment: round4(api),
    api_grams: round4(api / inp.radius),
    api_oz_in: inp.unit_system === "english" ? round4((4 * inp.journal_load) / inp.max_speed_rpm) : null,
    iso_moment: round4(iso),
    iso_grams: round4(iso / inp.radius),
    trial_weight: round4(tw),
    trial_force: round4(fraction * inp.journal_load),
  };
}

// ---------------------------------------------------------------------------
// Influence-coefficient solver
// ---------------------------------------------------------------------------

/** Returns null when the inputs have the wrong shape; throws when the matrix is singular. */
export function calculateInfluence(inp: InfluenceInput): InfluenceResult | null {
  const n = inp.planes.length;
  const m = inp.points.length;
  if (n < 1 || m < n) return null;
  const known = inp.coefficients ?? null;
  if (known && (known.length !== m || known.some((row) => row.length !== n))) return null;
  if (!known && inp.points.some((p) => (p.trial_runs ?? []).length !== n)) return null;
  if (inp.points.filter((p) => (p.weight ?? 1) > 0).length < n) return null;

  const mirror = (inp.phase_convention ?? "lag") === "lag" !== ((inp.weight_angle_direction ?? "against") === "against");
  const wIn = (mag: number, ang: number) => (mirror ? conj(toCx(mag, ang)) : toCx(mag, ang));
  const wOut = (z: Cx) => (mirror ? conj(z) : z);

  const zero = { magnitude: 0, angle: 0 };
  const e = inp.points.map((p) => toCx((p.slow_roll ?? zero).magnitude, (p.slow_roll ?? zero).angle));
  const a = inp.points.map((p, i) => sub(toCx(p.initial.magnitude, p.initial.angle), e[i]));

  let trials: Cx[] | null = null;
  let effect: number[] | null = null;
  let s: Cx[][];
  if (known) {
    s = known.map((row) => row.map((c) => toCx(c.magnitude, c.angle)));
  } else {
    const tr = inp.planes.map((pl) => wIn(pl.trial_weight ?? 1, pl.trial_angle ?? 0));
    trials = tr;
    const b = inp.points.map((p, i) => (p.trial_runs ?? []).map((r) => sub(toCx(r.magnitude, r.angle), e[i])));
    s = Array.from({ length: m }, () => Array.from({ length: n }, () => cx(0)));
    const cols: Cx[][] = [];
    for (let j = 0; j < n; j++) {
      const col: Cx[] = [];
      for (let i = 0; i < m; i++) {
        const ref = (inp.trial_mode ?? "independent") === "independent" || j === 0 ? a[i] : b[i][j - 1];
        const c = sub(b[i][j], ref);
        col.push(c);
        s[i][j] = div(c, tr[j]);
      }
      cols.push(col);
    }
    const aRms = rms(a);
    effect = cols.map((col) => (aRms > 1e-12 ? round4(rms(col) / aRms) : 0));
  }

  const sq = inp.points.map((p) => Math.sqrt(p.weight ?? 1));
  const sw = s.map((row, i) => row.map((z) => scale(z, sq[i])));
  const corr = leastSquares(sw, a.map((z, i) => scale(neg(z), sq[i])));
  const pred = a.map((ai, i) => s[i].reduce((t, sij, j) => add(t, mul(sij, corr[j])), ai));

  const k = FORCE_CONSTANTS[inp.unit_system];
  const radii = inp.planes.map((pl) => pl.radius);
  const forces = corr.map((z, j) => abs(z) * radii[j] * (inp.speed_rpm / k) ** 2);
  const moment = corr.map((z, j) => abs(z) * radii[j]);

  let tolerance: PlaneTolerance[] | null = null;
  if (inp.planes.some((pl) => pl.journal_load)) {
    const nMax = inp.max_speed_rpm || inp.speed_rpm;
    tolerance = inp.planes.map((pl) => {
      if (!pl.journal_load) return { api: null, iso: null, api_grams: null, iso_grams: null };
      const api = apiMoment(inp.unit_system, pl.journal_load, nMax);
      const iso = inp.iso_grade ? isoMoment(inp.unit_system, pl.journal_load, nMax, inp.iso_grade) : null;
      return {
        api: round4(api),
        iso: iso !== null ? round4(iso) : null,
        api_grams: round4(api / pl.radius),
        iso_grams: iso !== null ? round4(iso / pl.radius) : null,
      };
    });
  }

  let measured: Cx[] | null = null;
  let trim: Cx[] | null = null;
  if (inp.points.every((p) => p.residual)) {
    measured = inp.points.map((p, i) => sub(toCx(p.residual!.magnitude, p.residual!.angle), e[i]));
    trim = leastSquares(sw, measured.map((z, i) => scale(neg(z), sq[i])));
  }

  return {
    exact: m === n,
    coefficients: s.map((row) => row.map(toPv)),
    initial_compensated: a.map(toPv),
    trial_effect: effect,
    correction: corr.map((z) => toPv(wOut(z))),
    unbalance: corr.map((z) => toPv(wOut(neg(z)))),
    correction_keep_trial: trials ? corr.map((z, j) => toPv(wOut(sub(z, trials![j])))) : null,
    predicted_residual: pred.map(toPv),
    initial_rms: round4(rms(a)),
    predicted_rms: round4(rms(pred)),
    condition_index: round4(conditionIndex(sw)),
    force: forces.map(round4),
    force_ratio: inp.rotor_weight ? forces.map((f) => round4(f / inp.rotor_weight!)) : null,
    unbalance_moment: moment.map(round4),
    tolerance,
    measured_residual: measured ? measured.map(toPv) : null,
    measured_rms: measured ? round4(rms(measured)) : null,
    trim_correction: trim ? trim.map((z) => toPv(wOut(z))) : null,
    residual_moment: trim ? trim.map((z, j) => round4(abs(z) * radii[j])) : null,
  };
}
