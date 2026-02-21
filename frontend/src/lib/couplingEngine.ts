import type {
  CouplingTorqueResult,
  CouplingDrawResult,
  ThrustLoadingResult,
  UnitSystem,
} from "../types/coupling";

// Constants mirrored from backend constants.py
const TORQUE_CONSTANTS = {
  english: { hp_factor: 63000, hp_to_kw: 0.7457, torque_unit_factor: 1.0 },
  metric: { kw_factor: 9548.8, kw_to_hp: 1.341, torque_unit_factor: 1e-9 },
};

const DRAW_CONSTANTS = {
  english: { mils_factor: 1000.0 },
  metric: { mils_factor: 39.37 },
};

const THRUST_CONSTANTS = {
  metric: { bar_mm2_to_kgf: 0.010197 },
};

// ---------------------------------------------------------------------------
// Coupling Torque
// ---------------------------------------------------------------------------

export function calculateCouplingTorque(
  unitSystem: UnitSystem,
  modulusOfElasticity: number,
  outerDiameter: number,
  innerDiameter: number,
  interferenceFit: number,
  frictionCoefficient: number,
  axialLength: number,
  shaftRadius: number,
  percentContact: number,
  operatingSpeed: number,
  safetyFactor: number,
): CouplingTorqueResult {
  const od = outerDiameter;
  const id = innerDiameter;
  const e = modulusOfElasticity;

  const hub_bore_ratio = od / id;

  // Shrink pressure
  const shrink_pressure = (od ** 2 - id ** 2) * (interferenceFit * e) / (2 * id * od ** 2);

  // Torque
  const torqueRaw = 2 * Math.PI * frictionCoefficient * shrink_pressure
    * axialLength * percentContact * shaftRadius ** 2;

  let torque: number;
  let torque_ft_lb: number | null;
  let hp: number;
  let kw: number;

  if (unitSystem === "english") {
    torque = torqueRaw;
    torque_ft_lb = torque / 12.0;
    const k = TORQUE_CONSTANTS.english;
    hp = operatingSpeed * torque / k.hp_factor;
    kw = hp * k.hp_to_kw;
  } else {
    const k = TORQUE_CONSTANTS.metric;
    torque = torqueRaw * k.torque_unit_factor;
    torque_ft_lb = null;
    kw = torque * operatingSpeed / k.kw_factor;
    hp = kw * k.kw_to_hp;
  }

  return {
    hub_bore_ratio,
    shrink_pressure,
    torque,
    torque_ft_lb,
    horsepower: hp,
    kilowatts: kw,
    hp_with_safety: hp / safetyFactor,
    kw_with_safety: kw / safetyFactor,
  };
}

// ---------------------------------------------------------------------------
// Coupling Draw
// ---------------------------------------------------------------------------

export function calculateCouplingDraw(
  unitSystem: UnitSystem,
  largeEndDiameter: number,
  taper: number,
  interferenceRatio: number,
  largeEndDiameterTaper?: number,
  smallEndDiameter?: number,
  taperLength?: number,
): CouplingDrawResult {
  const milsFactor = DRAW_CONSTANTS[unitSystem].mils_factor;

  let calculated_taper: number | null = null;
  if (
    largeEndDiameterTaper !== undefined &&
    smallEndDiameter !== undefined &&
    taperLength !== undefined
  ) {
    calculated_taper = (largeEndDiameterTaper - smallEndDiameter) / taperLength;
  }

  const interference_fit = largeEndDiameter * interferenceRatio;
  const coupling_draw = interference_fit / taper;

  return {
    calculated_taper,
    interference_fit,
    interference_fit_mils: interference_fit * milsFactor,
    coupling_draw,
    coupling_draw_mils: coupling_draw * milsFactor,
  };
}

// ---------------------------------------------------------------------------
// Thrust Loading
// ---------------------------------------------------------------------------

export function calculateThrustLoading(
  unitSystem: UnitSystem,
  bearingOd: number,
  bearingId: number,
  numPads: number,
  padArcLength: number,
  ramDiameter: number,
  desiredPadLoading: number,
): ThrustLoadingResult {
  const circumference = Math.PI * bearingOd;
  const total_pad_length = numPads * padArcLength;

  const pad_fill_valid = total_pad_length < 0.9 * circumference;
  const pad_fill_ratio = pad_fill_valid ? total_pad_length / circumference : null;

  const bearing_area = Math.PI * (bearingOd ** 2 - bearingId ** 2) / 4;
  const ram_area = Math.PI * ramDiameter ** 2 / 4;

  let pad_area: number | null = null;
  let axial_load: number | null = null;
  let jack_pressure: number | null = null;

  if (pad_fill_valid && pad_fill_ratio !== null) {
    pad_area = bearing_area * pad_fill_ratio;

    if (unitSystem === "english") {
      axial_load = desiredPadLoading * pad_area;
      jack_pressure = axial_load / ram_area;
    } else {
      axial_load = desiredPadLoading * pad_area * THRUST_CONSTANTS.metric.bar_mm2_to_kgf;
      jack_pressure = (axial_load / ram_area) / THRUST_CONSTANTS.metric.bar_mm2_to_kgf;
    }
  }

  return {
    circumference,
    total_pad_length,
    pad_fill_ratio,
    pad_fill_valid,
    bearing_area,
    pad_area,
    axial_load,
    ram_area,
    jack_pressure,
  };
}
