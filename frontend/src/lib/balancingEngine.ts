import type {
  UnitSystem,
  Variant,
  PolarVector,
  SinglePlaneResult,
  TwoPlaneResult,
  ThreePlaneResult,
  SplitWeightResult,
} from "../types/balancing";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const FORCE_CONSTANTS: Record<UnitSystem, number> = {
  english: 4000,
  metric: 29900,
};

// ---------------------------------------------------------------------------
// Polar vector math
// ---------------------------------------------------------------------------

function polarToRect(mag: number, angleDeg: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [mag * Math.cos(rad), mag * Math.sin(rad)];
}

function rectToPolar(x: number, y: number): [number, number] {
  const mag = Math.sqrt(x * x + y * y);
  if (mag < 1e-12) return [0, 0];
  let angle = (Math.atan2(y, x) * 180) / Math.PI;
  if (angle < 0) angle += 360;
  return [mag, angle];
}

function normalizeAngle(a: number): number {
  a = a % 360;
  return a >= 0 ? a : a + 360;
}

function oppositeAngle(a: number): number {
  return normalizeAngle(a + 180);
}

function polarMultiply(
  m1: number, a1: number, m2: number, a2: number
): [number, number] {
  return [m1 * m2, normalizeAngle(a1 + a2)];
}

function polarDivide(
  m1: number, a1: number, m2: number, a2: number
): [number, number] {
  if (m2 < 1e-12) return [0, 0];
  return [m1 / m2, normalizeAngle(a1 - a2)];
}

function polarAdd(
  m1: number, a1: number, m2: number, a2: number
): [number, number] {
  const [x1, y1] = polarToRect(m1, a1);
  const [x2, y2] = polarToRect(m2, a2);
  return rectToPolar(x1 + x2, y1 + y2);
}

function polarSubtract(
  m1: number, a1: number, m2: number, a2: number
): [number, number] {
  const [x1, y1] = polarToRect(m1, a1);
  const [x2, y2] = polarToRect(m2, a2);
  return rectToPolar(x1 - x2, y1 - y2);
}

function equivalentWeight(mag: number, angle: number): [number, number] {
  if (mag >= 0) return [mag, angle];
  return [Math.abs(mag), oppositeAngle(angle)];
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function pv(mag: number, angle: number): PolarVector {
  // Normalize again after rounding: 359.996 would otherwise round to 360.00
  return { magnitude: round4(mag), angle: normalizeAngle(round2(normalizeAngle(angle))) };
}

/**
 * Dimensionless independence index of the sensitivity matrix (Hadamard ratio):
 * |det S| / product of row norms. 1 = fully independent planes/probes,
 * near 0 = nearly singular system (small reading errors -> large weight changes).
 */
function conditionIndex(rowMagnitudes: number[][], detMag: number): number {
  let normProduct = 1;
  for (const row of rowMagnitudes) {
    normProduct *= Math.sqrt(row.reduce((acc, m) => acc + m * m, 0));
  }
  return normProduct < 1e-12 ? 0 : detMag / normProduct;
}

/** RMS over probes of each response column |C_:j| divided by the RMS of |A|. */
function trialEffect(cols: number[][], aMags: number[]): number[] {
  const rms = (xs: number[]) => Math.sqrt(xs.reduce((t, x) => t + x * x, 0) / xs.length);
  const aRms = rms(aMags);
  if (aRms < 1e-12) return cols.map(() => 0);
  return cols.map((c) => round4(rms(c) / aRms));
}

function force(weightGrams: number, radius: number, rpm: number, k: number): number {
  return weightGrams * radius * (rpm / k) ** 2;
}

// ---------------------------------------------------------------------------
// Single-plane
// ---------------------------------------------------------------------------

export function calculateSinglePlane(
  unitSystem: UnitSystem,
  speedRpm: number,
  radius: number,
  rotorWeight: number,
  slowRoll: PolarVector,
  initialVib: PolarVector,
  vibWithCal: PolarVector,
  calWeight: number,
  calWeightAngle: number,
): SinglePlaneResult | null {
  if (speedRpm <= 0 || radius <= 0 || rotorWeight <= 0) return null;

  const k = FORCE_CONSTANTS[unitSystem];
  const [wM, wA] = equivalentWeight(calWeight, calWeightAngle);
  if (wM < 1e-12) return null;

  const eM = slowRoll.magnitude, eA = slowRoll.angle;
  const aM = initialVib.magnitude, aA = initialVib.angle;
  const bM = vibWithCal.magnitude, bA = vibWithCal.angle;

  const [acM, acA] = polarSubtract(aM, aA, eM, eA);
  const [bcM, bcA] = polarSubtract(bM, bA, eM, eA);
  const [cM, cA] = polarSubtract(bM, bA, aM, aA);

  const [sM, sA] = polarDivide(cM, cA, wM, wA);
  const siM = sM > 1e-12 ? 1 / sM : 0;
  const siA = sM > 1e-12 ? normalizeAngle(360 - sA) : 0;

  const [uM, uA] = polarDivide(acM, acA, sM, sA);
  const waA = oppositeAngle(uA);

  const f = force(uM, radius, speedRpm, k);
  const fr = rotorWeight > 0 ? f / rotorWeight : 0;

  return {
    initial_compensated: pv(acM, acA),
    cal_compensated: pv(bcM, bcA),
    response: pv(cM, cA),
    sensitivity: pv(sM, sA),
    sensitivity_inverse: pv(siM, siA),
    unbalance: pv(uM, uA),
    weight_add: pv(uM, waA),
    force: round4(f),
    force_ratio: round4(fr),
    trial_effect_ratio: acM > 1e-12 ? round4(cM / acM) : 0,
    weight_add_keep_trial: pv(...polarSubtract(uM, waA, wM, wA)),
  };
}

// ---------------------------------------------------------------------------
// Two-plane
// ---------------------------------------------------------------------------

export function calculateTwoPlane(
  unitSystem: UnitSystem,
  variant: Variant,
  speedRpm: number,
  radiusP1: number,
  radiusP2: number,
  rotorWeight: number,
  sr1: PolarVector,
  sr2: PolarVector,
  iv1: PolarVector,
  iv2: PolarVector,
  b11: PolarVector,
  b21: PolarVector,
  b12: PolarVector,
  b22: PolarVector,
  cw1: number,
  cw1a: number,
  cw2: number,
  cw2a: number,
): TwoPlaneResult | null {
  if (speedRpm <= 0 || radiusP1 <= 0 || radiusP2 <= 0 || rotorWeight <= 0) return null;

  const k = FORCE_CONSTANTS[unitSystem];
  const [w1M, w1A] = equivalentWeight(cw1, cw1a);
  const [w2M, w2A] = equivalentWeight(cw2, cw2a);
  if (w1M < 1e-12 || w2M < 1e-12) return null;

  // Runout compensation
  const [a1M, a1A] = polarSubtract(iv1.magnitude, iv1.angle, sr1.magnitude, sr1.angle);
  const [a2M, a2A] = polarSubtract(iv2.magnitude, iv2.angle, sr2.magnitude, sr2.angle);
  const [b11cM, b11cA] = polarSubtract(b11.magnitude, b11.angle, sr1.magnitude, sr1.angle);
  const [b21cM, b21cA] = polarSubtract(b21.magnitude, b21.angle, sr2.magnitude, sr2.angle);
  const [b12cM, b12cA] = polarSubtract(b12.magnitude, b12.angle, sr1.magnitude, sr1.angle);
  const [b22cM, b22cA] = polarSubtract(b22.magnitude, b22.angle, sr2.magnitude, sr2.angle);

  // C matrix
  let c11M: number, c11A: number, c21M: number, c21A: number;
  let c12M: number, c12A: number, c22M: number, c22A: number;

  if (variant === "A") {
    [c11M, c11A] = polarSubtract(b11cM, b11cA, a1M, a1A);
    [c21M, c21A] = polarSubtract(b21cM, b21cA, a2M, a2A);
    [c12M, c12A] = polarSubtract(b12cM, b12cA, a1M, a1A);
    [c22M, c22A] = polarSubtract(b22cM, b22cA, a2M, a2A);
  } else if (variant === "B") {
    [c11M, c11A] = polarSubtract(b11cM, b11cA, a1M, a1A);
    [c21M, c21A] = polarSubtract(b21cM, b21cA, a2M, a2A);
    [c12M, c12A] = polarSubtract(b12cM, b12cA, b11cM, b11cA);
    [c22M, c22A] = polarSubtract(b22cM, b22cA, b21cM, b21cA);
  } else {
    [c11M, c11A] = polarSubtract(b11cM, b11cA, b12cM, b12cA);
    [c21M, c21A] = polarSubtract(b21cM, b21cA, b22cM, b22cA);
    [c12M, c12A] = polarSubtract(b12cM, b12cA, a1M, a1A);
    [c22M, c22A] = polarSubtract(b22cM, b22cA, a2M, a2A);
  }

  // Sensitivity
  const [s11M, s11A] = polarDivide(c11M, c11A, w1M, w1A);
  const [s21M, s21A] = polarDivide(c21M, c21A, w1M, w1A);
  const [s12M, s12A] = polarDivide(c12M, c12A, w2M, w2A);
  const [s22M, s22A] = polarDivide(c22M, c22A, w2M, w2A);

  // Determinant
  const [p1M, p1A] = polarMultiply(s11M, s11A, s22M, s22A);
  const [p2M, p2A] = polarMultiply(s12M, s12A, s21M, s21A);
  const [lM, lA] = polarSubtract(p1M, p1A, p2M, p2A);
  if (lM < 1e-12) return null;

  // X coefficients
  const [x11M, x11A] = polarDivide(s11M, s11A, lM, lA);
  const [x12M, x12A] = polarDivide(s12M, s12A, lM, lA);
  const [x21M, x21A] = polarDivide(s21M, s21A, lM, lA);
  const [x22M, x22A] = polarDivide(s22M, s22A, lM, lA);

  // Unbalance
  const [t1M, t1A] = polarMultiply(a1M, a1A, x22M, x22A);
  const [t2M, t2A] = polarMultiply(a2M, a2A, x12M, x12A);
  const [u1M, u1A] = polarSubtract(t1M, t1A, t2M, t2A);

  const [t3M, t3A] = polarMultiply(a2M, a2A, x11M, x11A);
  const [t4M, t4A] = polarMultiply(a1M, a1A, x21M, x21A);
  const [u2M, u2A] = polarSubtract(t3M, t3A, t4M, t4A);

  const wa1A = oppositeAngle(u1A);
  const wa2A = oppositeAngle(u2A);

  const f1 = force(u1M, radiusP1, speedRpm, k);
  const f2 = force(u2M, radiusP2, speedRpm, k);

  return {
    a1c: pv(a1M, a1A),
    a2c: pv(a2M, a2A),
    b11c: pv(b11cM, b11cA),
    b21c: pv(b21cM, b21cA),
    b12c: pv(b12cM, b12cA),
    b22c: pv(b22cM, b22cA),
    c11: pv(c11M, c11A),
    c21: pv(c21M, c21A),
    c12: pv(c12M, c12A),
    c22: pv(c22M, c22A),
    s11: pv(s11M, s11A),
    s12: pv(s12M, s12A),
    s21: pv(s21M, s21A),
    s22: pv(s22M, s22A),
    unbalance_1: pv(u1M, u1A),
    unbalance_2: pv(u2M, u2A),
    weight_add_1: pv(u1M, wa1A),
    weight_add_2: pv(u2M, wa2A),
    force_1: round4(f1),
    force_ratio_1: round4(rotorWeight > 0 ? f1 / rotorWeight : 0),
    force_2: round4(f2),
    force_ratio_2: round4(rotorWeight > 0 ? f2 / rotorWeight : 0),
    condition_index: round4(conditionIndex([[s11M, s12M], [s21M, s22M]], lM)),
    weight_add_keep_trial_1: pv(...polarSubtract(u1M, wa1A, w1M, w1A)),
    weight_add_keep_trial_2: pv(...polarSubtract(u2M, wa2A, w2M, w2A)),
    ...(([e1, e2]) => ({ trial_effect_1: e1, trial_effect_2: e2 }))(
      trialEffect([[c11M, c21M], [c12M, c22M]], [a1M, a2M]),
    ),
  };
}

// ---------------------------------------------------------------------------
// Three-plane
// ---------------------------------------------------------------------------

function det2(
  aM: number, aA: number, bM: number, bA: number,
  cM: number, cA: number, dM: number, dA: number,
): [number, number] {
  const [p1M, p1A] = polarMultiply(aM, aA, dM, dA);
  const [p2M, p2A] = polarMultiply(bM, bA, cM, cA);
  return polarSubtract(p1M, p1A, p2M, p2A);
}

export function calculateThreePlane(
  unitSystem: UnitSystem,
  speedRpm: number,
  rP1: number,
  rP2: number,
  rP3: number,
  rotorWeight: number,
  sr1: PolarVector, sr2: PolarVector, sr3: PolarVector,
  iv1: PolarVector, iv2: PolarVector, iv3: PolarVector,
  b11: PolarVector, b21: PolarVector, b31: PolarVector,
  b12: PolarVector, b22: PolarVector, b32: PolarVector,
  b13: PolarVector, b23: PolarVector, b33: PolarVector,
  cw1: number, cw1a: number,
  cw2: number, cw2a: number,
  cw3: number, cw3a: number,
): ThreePlaneResult | null {
  if (speedRpm <= 0 || rP1 <= 0 || rP2 <= 0 || rP3 <= 0 || rotorWeight <= 0) return null;

  const k = FORCE_CONSTANTS[unitSystem];
  const [w1M, w1A] = equivalentWeight(cw1, cw1a);
  const [w2M, w2A] = equivalentWeight(cw2, cw2a);
  const [w3M, w3A] = equivalentWeight(cw3, cw3a);
  if (w1M < 1e-12 || w2M < 1e-12 || w3M < 1e-12) return null;

  // Runout compensation
  const [a1M, a1A] = polarSubtract(iv1.magnitude, iv1.angle, sr1.magnitude, sr1.angle);
  const [a2M, a2A] = polarSubtract(iv2.magnitude, iv2.angle, sr2.magnitude, sr2.angle);
  const [a3M, a3A] = polarSubtract(iv3.magnitude, iv3.angle, sr3.magnitude, sr3.angle);

  const [b11cM, b11cA] = polarSubtract(b11.magnitude, b11.angle, sr1.magnitude, sr1.angle);
  const [b21cM, b21cA] = polarSubtract(b21.magnitude, b21.angle, sr2.magnitude, sr2.angle);
  const [b31cM, b31cA] = polarSubtract(b31.magnitude, b31.angle, sr3.magnitude, sr3.angle);
  const [b12cM, b12cA] = polarSubtract(b12.magnitude, b12.angle, sr1.magnitude, sr1.angle);
  const [b22cM, b22cA] = polarSubtract(b22.magnitude, b22.angle, sr2.magnitude, sr2.angle);
  const [b32cM, b32cA] = polarSubtract(b32.magnitude, b32.angle, sr3.magnitude, sr3.angle);
  const [b13cM, b13cA] = polarSubtract(b13.magnitude, b13.angle, sr1.magnitude, sr1.angle);
  const [b23cM, b23cA] = polarSubtract(b23.magnitude, b23.angle, sr2.magnitude, sr2.angle);
  const [b33cM, b33cA] = polarSubtract(b33.magnitude, b33.angle, sr3.magnitude, sr3.angle);

  // C matrix: Cij = Bij_comp - Ai_comp
  const [c11M, c11A] = polarSubtract(b11cM, b11cA, a1M, a1A);
  const [c21M, c21A] = polarSubtract(b21cM, b21cA, a2M, a2A);
  const [c31M, c31A] = polarSubtract(b31cM, b31cA, a3M, a3A);
  const [c12M, c12A] = polarSubtract(b12cM, b12cA, a1M, a1A);
  const [c22M, c22A] = polarSubtract(b22cM, b22cA, a2M, a2A);
  const [c32M, c32A] = polarSubtract(b32cM, b32cA, a3M, a3A);
  const [c13M, c13A] = polarSubtract(b13cM, b13cA, a1M, a1A);
  const [c23M, c23A] = polarSubtract(b23cM, b23cA, a2M, a2A);
  const [c33M, c33A] = polarSubtract(b33cM, b33cA, a3M, a3A);

  // Sensitivity: Sij = Cij / Wj
  const [s11M, s11A] = polarDivide(c11M, c11A, w1M, w1A);
  const [s21M, s21A] = polarDivide(c21M, c21A, w1M, w1A);
  const [s31M, s31A] = polarDivide(c31M, c31A, w1M, w1A);
  const [s12M, s12A] = polarDivide(c12M, c12A, w2M, w2A);
  const [s22M, s22A] = polarDivide(c22M, c22A, w2M, w2A);
  const [s32M, s32A] = polarDivide(c32M, c32A, w2M, w2A);
  const [s13M, s13A] = polarDivide(c13M, c13A, w3M, w3A);
  const [s23M, s23A] = polarDivide(c23M, c23A, w3M, w3A);
  const [s33M, s33A] = polarDivide(c33M, c33A, w3M, w3A);

  // 3x3 determinant cofactor expansion along row 1
  const [cof11M, cof11A] = det2(s22M, s22A, s23M, s23A, s32M, s32A, s33M, s33A);
  const [cof12M, cof12A] = det2(s21M, s21A, s23M, s23A, s31M, s31A, s33M, s33A);
  const [cof13M, cof13A] = det2(s21M, s21A, s22M, s22A, s31M, s31A, s32M, s32A);

  const [dt1M, dt1A] = polarMultiply(s11M, s11A, cof11M, cof11A);
  const [dt2M, dt2A] = polarMultiply(s12M, s12A, cof12M, cof12A);
  const [dt3M, dt3A] = polarMultiply(s13M, s13A, cof13M, cof13A);

  let [detM, detA] = polarSubtract(dt1M, dt1A, dt2M, dt2A);
  [detM, detA] = polarAdd(detM, detA, dt3M, dt3A);
  if (detM < 1e-12) return null;

  // Cramer U1
  const [n1c1M, n1c1A] = det2(s22M, s22A, s23M, s23A, s32M, s32A, s33M, s33A);
  const [n1c2M, n1c2A] = det2(s12M, s12A, s13M, s13A, s32M, s32A, s33M, s33A);
  const [n1c3M, n1c3A] = det2(s12M, s12A, s13M, s13A, s22M, s22A, s23M, s23A);

  const [n1t1M, n1t1A] = polarMultiply(a1M, a1A, n1c1M, n1c1A);
  const [n1t2M, n1t2A] = polarMultiply(a2M, a2A, n1c2M, n1c2A);
  const [n1t3M, n1t3A] = polarMultiply(a3M, a3A, n1c3M, n1c3A);

  let [num1M, num1A] = polarSubtract(n1t1M, n1t1A, n1t2M, n1t2A);
  [num1M, num1A] = polarAdd(num1M, num1A, n1t3M, n1t3A);
  const [u1M, u1A] = polarDivide(num1M, num1A, detM, detA);

  // Cramer U2
  // | S11 A1c S13 ; S21 A2c S23 ; S31 A3c S33 | expanded along column 1
  const [n2c1M, n2c1A] = det2(a2M, a2A, s23M, s23A, a3M, a3A, s33M, s33A);
  const [n2c2M, n2c2A] = det2(a1M, a1A, s13M, s13A, a3M, a3A, s33M, s33A);
  const [n2c3M, n2c3A] = det2(a1M, a1A, s13M, s13A, a2M, a2A, s23M, s23A);

  const [n2t1M, n2t1A] = polarMultiply(s11M, s11A, n2c1M, n2c1A);
  const [n2t2M, n2t2A] = polarMultiply(s21M, s21A, n2c2M, n2c2A);
  const [n2t3M, n2t3A] = polarMultiply(s31M, s31A, n2c3M, n2c3A);

  let [num2M, num2A] = polarSubtract(n2t1M, n2t1A, n2t2M, n2t2A);
  [num2M, num2A] = polarAdd(num2M, num2A, n2t3M, n2t3A);
  const [u2M, u2A] = polarDivide(num2M, num2A, detM, detA);

  // Cramer U3
  const [n3c1M, n3c1A] = det2(s22M, s22A, a2M, a2A, s32M, s32A, a3M, a3A);
  // | S11 S12 A1c ; S21 S22 A2c ; S31 S32 A3c | expanded along row 1
  const [n3c2M, n3c2A] = det2(s21M, s21A, a2M, a2A, s31M, s31A, a3M, a3A);
  const [n3c3M, n3c3A] = det2(s21M, s21A, s22M, s22A, s31M, s31A, s32M, s32A);

  const [n3t1M, n3t1A] = polarMultiply(s11M, s11A, n3c1M, n3c1A);
  const [n3t2M, n3t2A] = polarMultiply(s12M, s12A, n3c2M, n3c2A);
  const [n3t3M, n3t3A] = polarMultiply(a1M, a1A, n3c3M, n3c3A);

  let [num3M, num3A] = polarSubtract(n3t1M, n3t1A, n3t2M, n3t2A);
  [num3M, num3A] = polarAdd(num3M, num3A, n3t3M, n3t3A);
  const [u3M, u3A] = polarDivide(num3M, num3A, detM, detA);

  const f1 = force(u1M, rP1, speedRpm, k);
  const f2 = force(u2M, rP2, speedRpm, k);
  const f3 = force(u3M, rP3, speedRpm, k);

  return {
    a1c: pv(a1M, a1A), a2c: pv(a2M, a2A), a3c: pv(a3M, a3A),
    s11: pv(s11M, s11A), s12: pv(s12M, s12A), s13: pv(s13M, s13A),
    s21: pv(s21M, s21A), s22: pv(s22M, s22A), s23: pv(s23M, s23A),
    s31: pv(s31M, s31A), s32: pv(s32M, s32A), s33: pv(s33M, s33A),
    unbalance_1: pv(u1M, u1A), unbalance_2: pv(u2M, u2A), unbalance_3: pv(u3M, u3A),
    weight_add_1: pv(u1M, oppositeAngle(u1A)),
    weight_add_2: pv(u2M, oppositeAngle(u2A)),
    weight_add_3: pv(u3M, oppositeAngle(u3A)),
    force_1: round4(f1), force_ratio_1: round4(rotorWeight > 0 ? f1 / rotorWeight : 0),
    force_2: round4(f2), force_ratio_2: round4(rotorWeight > 0 ? f2 / rotorWeight : 0),
    force_3: round4(f3), force_ratio_3: round4(rotorWeight > 0 ? f3 / rotorWeight : 0),
    condition_index: round4(conditionIndex([[s11M, s12M, s13M], [s21M, s22M, s23M], [s31M, s32M, s33M]], detM)),
    weight_add_keep_trial_1: pv(...polarSubtract(u1M, oppositeAngle(u1A), w1M, w1A)),
    weight_add_keep_trial_2: pv(...polarSubtract(u2M, oppositeAngle(u2A), w2M, w2A)),
    weight_add_keep_trial_3: pv(...polarSubtract(u3M, oppositeAngle(u3A), w3M, w3A)),
    ...(([e1, e2, e3]) => ({ trial_effect_1: e1, trial_effect_2: e2, trial_effect_3: e3 }))(
      trialEffect([[c11M, c21M, c31M], [c12M, c22M, c32M], [c13M, c23M, c33M]], [a1M, a2M, a3M]),
    ),
  };
}

// ---------------------------------------------------------------------------
// Weight splitting
// ---------------------------------------------------------------------------

/**
 * Split a correction weight between the two adjacent holes of N equally spaced
 * holes. Hole 1 is at firstHoleAngle; holes are numbered toward increasing angle.
 * w1 @ t1 + w2 @ t2 equals the correction weight (vector sum).
 */
export function splitWeight(
  magnitude: number,
  angle: number,
  numHoles: number,
  firstHoleAngle = 0,
): SplitWeightResult | null {
  if (!(magnitude > 0) || !Number.isInteger(numHoles) || numHoles < 3) return null;
  const spacing = 360 / numHoles;
  const rel = normalizeAngle(angle - firstHoleAngle);
  const k = Math.floor(rel / spacing) % numHoles;
  const frac = rel - k * spacing;
  const s = Math.sin((spacing * Math.PI) / 180);
  const w1 = (magnitude * Math.sin(((spacing - frac) * Math.PI) / 180)) / s;
  const w2 = (magnitude * Math.sin((frac * Math.PI) / 180)) / s;
  return {
    hole_1: k + 1,
    hole_1_angle: round2(normalizeAngle(firstHoleAngle + k * spacing)),
    weight_1: round4(w1),
    hole_2: ((k + 1) % numHoles) + 1,
    hole_2_angle: round2(normalizeAngle(firstHoleAngle + (k + 1) * spacing)),
    weight_2: round4(w2),
  };
}
