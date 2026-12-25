/**
 * Mirror tests: the TypeScript engines must give the same numbers as the
 * Python engines (the source of truth). The cases and the Python results come
 * from backend/scripts/export_engine_fixtures.py.
 */
import { describe, expect, it } from "vitest";
import fixtures from "./__fixtures__/engine-cases.json";
import { calculate as calculateVibration } from "./vibrationEngine";
import { calculateSinglePlane, calculateTwoPlane, calculateThreePlane, splitWeight } from "./balancingEngine";
import { calculateInfluence, calculateTolerance } from "./influenceEngine";
import { calculateCouplingDraw, calculateCouplingTorque, calculateThrustLoading } from "./couplingEngine";
import type { Detection, FrequencyUnit, PhaseConvention, UnitSystem, VibrationSource } from "../types/vibration";
import type { InfluenceInput, PolarVector, ToleranceInput, Variant } from "../types/balancing";

const REL = 1e-3;

/** Compare numbers with relative tolerance; angles compared modulo 360. */
function expectClose(actual: unknown, expected: unknown, path: string): void {
  if (expected === null || expected === undefined) {
    expect(actual ?? null, path).toBeNull();
    return;
  }
  if (typeof expected === "number") {
    expect(typeof actual, path).toBe("number");
    const a = actual as number;
    if (path.endsWith(".angle") || path.endsWith(".phase")) {
      const diff = Math.abs(((a - expected + 540) % 360) - 180);
      expect(diff, `${path}: ${a} vs ${expected}`).toBeLessThan(0.02);
      return;
    }
    const tol = Math.max(Math.abs(expected) * REL, 1e-4);
    expect(Math.abs(a - expected), `${path}: ${a} vs ${expected}`).toBeLessThanOrEqual(tol);
    return;
  }
  if (typeof expected === "object") {
    for (const [k, v] of Object.entries(expected as Record<string, unknown>)) {
      expectClose((actual as Record<string, unknown>)[k], v, `${path}.${k}`);
    }
    return;
  }
  expect(actual, path).toEqual(expected);
}

type Vec = { magnitude: number; angle: number };
const pv = (x: Vec): PolarVector => ({ magnitude: x.magnitude, angle: x.angle });

describe("vibration vector engine mirrors Python", () => {
  fixtures.vibration.forEach(({ input: i, output }, n) => {
    it(`case ${n}: ${i.unit_system} ${i.frequency_unit} ${i.source} @ ${i.phase}°`, () => {
      const r = calculateVibration(
        i.frequency,
        i.frequency_unit as FrequencyUnit,
        i.unit_system as UnitSystem,
        i.source as VibrationSource,
        i.amplitude,
        i.phase,
        {
          inputDetection: (i as { input_detection?: Detection }).input_detection ?? null,
          displacementDetection: (i as { displacement_detection?: Detection }).displacement_detection,
          velocityDetection: (i as { velocity_detection?: Detection }).velocity_detection,
          accelerationDetection: (i as { acceleration_detection?: Detection }).acceleration_detection,
          phaseConvention: (i as { phase_convention?: PhaseConvention }).phase_convention,
        },
      );
      expectClose(r, output, "vibration");
    });
  });
});

describe("balancing engine mirrors Python", () => {
  fixtures.single_plane.forEach(({ input: i, output }, n) => {
    it(`single plane case ${n}`, () => {
      const r = calculateSinglePlane(
        i.unit_system as UnitSystem, i.speed_rpm, i.radius, i.rotor_weight,
        pv(i.slow_roll), pv(i.initial_vibration), pv(i.vibration_with_cal),
        i.cal_weight, i.cal_weight_angle,
      );
      expectClose(r, output, "single");
    });
  });

  fixtures.two_plane.forEach(({ input: i, output }, n) => {
    it(`two plane case ${n} (variant ${i.variant})`, () => {
      const r = calculateTwoPlane(
        i.unit_system as UnitSystem, i.variant as Variant, i.speed_rpm,
        i.radius_plane1, i.radius_plane2, i.rotor_weight,
        pv(i.slow_roll_1), pv(i.slow_roll_2), pv(i.initial_vib_1), pv(i.initial_vib_2),
        pv(i.vib_cal_plane1_probe1), pv(i.vib_cal_plane1_probe2),
        pv(i.vib_cal_plane2_probe1), pv(i.vib_cal_plane2_probe2),
        i.cal_weight_1, i.cal_weight_1_angle, i.cal_weight_2, i.cal_weight_2_angle,
      );
      // The Python result also lists the C matrix and compensated B readings;
      // every field the TS result has must match.
      expectClose(r, output, "two");
    });
  });

  fixtures.three_plane.forEach(({ input: i, output }, n) => {
    it(`three plane case ${n}`, () => {
      const r = calculateThreePlane(
        i.unit_system as UnitSystem, i.speed_rpm,
        i.radius_plane1, i.radius_plane2, i.radius_plane3, i.rotor_weight,
        pv(i.slow_roll_1), pv(i.slow_roll_2), pv(i.slow_roll_3),
        pv(i.initial_vib_1), pv(i.initial_vib_2), pv(i.initial_vib_3),
        pv(i.b11), pv(i.b21), pv(i.b31), pv(i.b12), pv(i.b22), pv(i.b32),
        pv(i.b13), pv(i.b23), pv(i.b33),
        i.cal_weight_1, i.cal_weight_1_angle, i.cal_weight_2, i.cal_weight_2_angle,
        i.cal_weight_3, i.cal_weight_3_angle,
      );
      expectClose(r, output, "three");
    });
  });
});

describe("weight splitting mirrors Python", () => {
  fixtures.split_weight.forEach(({ input: i, output }, n) => {
    it(`split case ${n}`, () => {
      expectClose(splitWeight(i.magnitude, i.angle, i.num_holes, i.first_hole_angle), output, "split");
    });
  });
});

describe("coupling engine mirrors Python", () => {
  fixtures.coupling_torque.forEach(({ input: i, output }, n) => {
    it(`torque case ${n}`, () => {
      const r = calculateCouplingTorque(
        i.unit_system as UnitSystem, i.modulus_of_elasticity, i.outer_diameter, i.inner_diameter,
        i.interference_fit, i.friction_coefficient, i.axial_length, i.shaft_radius,
        i.percent_contact, i.operating_speed, i.safety_factor,
      );
      expectClose(r, output, "torque");
    });
  });

  fixtures.coupling_draw.forEach(({ input: i, output }, n) => {
    it(`draw case ${n}`, () => {
      const extra = i as { large_end_diameter_taper?: number; small_end_diameter?: number; taper_length?: number };
      const r = calculateCouplingDraw(
        i.unit_system as UnitSystem, i.large_end_diameter, i.taper, i.interference_ratio,
        extra.large_end_diameter_taper, extra.small_end_diameter, extra.taper_length,
      );
      expectClose(r, output, "draw");
    });
  });

  fixtures.thrust_loading.forEach(({ input: i, output }, n) => {
    it(`thrust case ${n}`, () => {
      const r = calculateThrustLoading(
        i.unit_system as UnitSystem, i.bearing_od, i.bearing_id, i.num_pads,
        i.pad_arc_length, i.ram_diameter, i.desired_pad_loading,
      );
      expectClose(r, output, "thrust");
    });
  });
});

describe("influence-coefficient engine mirrors Python", () => {
  fixtures.influence.forEach(({ input, output }, n) => {
    it(`influence case ${n}`, () => {
      const r = calculateInfluence(input as unknown as InfluenceInput);
      expectClose(r, output, "influence");
    });
  });

  fixtures.tolerance.forEach(({ input, output }, n) => {
    it(`tolerance case ${n}`, () => {
      expectClose(calculateTolerance(input as unknown as ToleranceInput), output, "tolerance");
    });
  });

  it("rejects fewer points than planes and throws on a singular matrix", () => {
    const v = (magnitude: number, angle: number) => ({ magnitude, angle });
    expect(
      calculateInfluence({
        unit_system: "english", speed_rpm: 3600, planes: [{ radius: 1 }, { radius: 1 }],
        points: [{ initial: v(1, 0), trial_runs: [v(1, 0), v(1, 0)] }],
      }),
    ).toBeNull();
    expect(() =>
      calculateInfluence({
        unit_system: "english", speed_rpm: 3600,
        planes: [{ radius: 1, trial_weight: 1 }, { radius: 1, trial_weight: 1 }],
        points: [
          { initial: v(1, 0), trial_runs: [v(2, 0), v(2, 0)] },
          { initial: v(1, 90), trial_runs: [v(Math.SQRT2, 45), v(Math.SQRT2, 45)] },
        ],
      }),
    ).toThrow();
  });
});
