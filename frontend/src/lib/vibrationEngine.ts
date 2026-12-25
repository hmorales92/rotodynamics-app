import type {
  UnitSystem,
  FrequencyUnit,
  VibrationSource,
  ConversionResult,
  ConversionOptions,
  Detection,
} from "../types/vibration";

// Constants keyed by (unitSystem, freqUnit)
const CONSTANTS: Record<string, { dv: number; da: number; va: number }> = {
  "english-hz":  { dv: 318.31, da: 139.85, va: 61.44 },
  "english-cpm": { dv: 19098.6, da: 8390.8, va: 3686.4 },
  "metric-hz":   { dv: 318.31, da: 225.08, va: 159.16 },
  "metric-cpm":  { dv: 19098.6, da: 13504.8, va: 9549.3 },
};

const UNIT_FACTORS = { length: 25.4, velocity: 25.4, accel: 9.8066 };

type Quantity = "displacement" | "velocity" | "acceleration";

const BASE_UNITS: Record<UnitSystem, Record<Quantity, string>> = {
  english: { displacement: "Mils", velocity: "IPS", acceleration: "G's" },
  metric: { displacement: "µm", velocity: "mm/s", acceleration: "m/s²" },
};
const DETECTION_LABEL: Record<Detection, string> = { pp: "p-p", pk: "pk", rms: "rms" };

/** The conversion constants work with displacement p-p and velocity/acceleration pk. */
export const STANDARD_DETECTION: Record<Quantity, Detection> = {
  displacement: "pp",
  velocity: "pk",
  acceleration: "pk",
};

/** Peak value = reading × factor (pure sine wave). */
const TO_PEAK: Record<Detection, number> = { pk: 1, pp: 0.5, rms: Math.SQRT2 };

export function changeDetection(value: number, from: Detection, to: Detection): number {
  return (value * TO_PEAK[from]) / TO_PEAK[to];
}

export function unitLabel(unitSystem: UnitSystem, q: Quantity, d: Detection): string {
  return `${BASE_UNITS[unitSystem][q]} ${DETECTION_LABEL[d]}`;
}

/** Lead <-> lag phase: angle -> 360 - angle (0 stays 0). */
function mirror(angle: number): number {
  return (360 - angle) % 360;
}

// Amplitude conversions
function dispToVel(freq: number, disp: number, kDv: number): number {
  return (freq * disp) / kDv;
}
function dispToAccel(freq: number, disp: number, kDa: number): number {
  return disp * (freq / kDa) ** 2;
}
function velToDisp(freq: number, vel: number, kDv: number): number {
  return (kDv * vel) / freq;
}
function velToAccel(freq: number, vel: number, kVa: number): number {
  return (vel * freq) / kVa;
}
function accelToDisp(freq: number, accel: number, kDa: number): number {
  return accel * (kDa / freq) ** 2;
}
function accelToVel(freq: number, accel: number, kVa: number): number {
  return (kVa * accel) / freq;
}

// Phase wrapping
function phaseAdd90(angle: number): number {
  // "< 90" (not "<= 90") so that 90° maps to 0° instead of 360°
  return angle < 90 ? angle + 270 : angle - 90;
}
function phaseAdd180(angle: number): number {
  return angle < 180 ? angle + 180 : angle - 180;
}
function phaseSub90(angle: number): number {
  return angle >= 270 ? angle - 270 : angle + 90;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function calculate(
  frequency: number,
  frequencyUnit: FrequencyUnit,
  unitSystem: UnitSystem,
  source: VibrationSource,
  amplitudeIn: number,
  phaseIn: number,
  opts: ConversionOptions = {},
): ConversionResult | null {
  if (frequency <= 0) return null;
  const std = STANDARD_DETECTION[source];
  const amplitude = changeDetection(amplitudeIn, opts.inputDetection ?? std, std);
  const lead = opts.phaseConvention === "lead";
  const phase = lead ? mirror(phaseIn) : phaseIn;

  const k = CONSTANTS[`${unitSystem}-${frequencyUnit}`];
  const { dv: kDv, da: kDa, va: kVa } = k;

  let dAmp: number, dPh: number;
  let vAmp: number, vPh: number;
  let aAmp: number, aPh: number;

  if (source === "displacement") {
    dAmp = amplitude; dPh = phase;
    vAmp = dispToVel(frequency, amplitude, kDv);
    vPh = phaseAdd90(phase);
    aAmp = dispToAccel(frequency, amplitude, kDa);
    aPh = phaseAdd180(phase);
  } else if (source === "velocity") {
    vAmp = amplitude; vPh = phase;
    dAmp = velToDisp(frequency, amplitude, kDv);
    dPh = phaseSub90(phase);
    aAmp = velToAccel(frequency, amplitude, kVa);
    aPh = phaseAdd90(phase);
  } else {
    aAmp = amplitude; aPh = phase;
    dAmp = accelToDisp(frequency, amplitude, kDa);
    dPh = phaseAdd180(phase);
    vAmp = accelToVel(frequency, amplitude, kVa);
    vPh = phaseSub90(phase);
  }

  if (lead) {
    dPh = mirror(dPh);
    vPh = mirror(vPh);
    aPh = mirror(aPh);
  }
  const det: Record<Quantity, Detection> = {
    displacement: opts.displacementDetection ?? "pp",
    velocity: opts.velocityDetection ?? "pk",
    acceleration: opts.accelerationDetection ?? "pk",
  };
  dAmp = changeDetection(dAmp, "pp", det.displacement);
  vAmp = changeDetection(vAmp, "pk", det.velocity);
  aAmp = changeDetection(aAmp, "pk", det.acceleration);

  const altSys: UnitSystem = unitSystem === "english" ? "metric" : "english";
  const label = (sys: UnitSystem) => ({
    displacement: unitLabel(sys, "displacement", det.displacement),
    velocity: unitLabel(sys, "velocity", det.velocity),
    acceleration: unitLabel(sys, "acceleration", det.acceleration),
  });
  const units = label(unitSystem);
  const altUnits = label(altSys);

  let dAlt: number, vAlt: number, aAlt: number;
  if (unitSystem === "english") {
    dAlt = dAmp * UNIT_FACTORS.length;
    vAlt = vAmp * UNIT_FACTORS.velocity;
    aAlt = aAmp * UNIT_FACTORS.accel;
  } else {
    dAlt = dAmp / UNIT_FACTORS.length;
    vAlt = vAmp / UNIT_FACTORS.velocity;
    aAlt = aAmp / UNIT_FACTORS.accel;
  }

  return {
    displacement:     { amplitude: round4(dAmp), phase: round2(dPh), unit: units.displacement },
    velocity:         { amplitude: round4(vAmp), phase: round2(vPh), unit: units.velocity },
    acceleration:     { amplitude: round4(aAmp), phase: round2(aPh), unit: units.acceleration },
    displacement_alt: { amplitude: round4(dAlt), phase: round2(dPh), unit: altUnits.displacement },
    velocity_alt:     { amplitude: round4(vAlt), phase: round2(vPh), unit: altUnits.velocity },
    acceleration_alt: { amplitude: round4(aAlt), phase: round2(aPh), unit: altUnits.acceleration },
  };
}
